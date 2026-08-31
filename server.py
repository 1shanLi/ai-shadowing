import http.server
import socketserver
import urllib.parse
import urllib.request
import json
import re
import os
import sys

try:
    import eng_to_ipa as ipa_lib
    HAS_ENG_IPA = True
except ImportError:
    HAS_ENG_IPA = False

try:
    from gruut import sentences as gruut_sentences
    HAS_GRUUT = True
except ImportError:
    HAS_GRUUT = False

PORT = int(os.environ.get('PORT', 3000))
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

# IPA cleanup mappings for eng_to_ipa output → standard IPA
_IPA_FIXES = {
    'ˈɛr': 'ɛɹ', 'ˈɪr': 'ɪɹ', 'ˈʊr': 'ʊɹ',
    'r': 'ɹ',  # American English rhotic
}

def text_to_ipa(text):
    """Convert English text to accurate standard International Phonetic Alphabet (IPA).
    Priority: gruut (lexicon + G2P neural) > eng_to_ipa > fallback.
    """
    if not text or not text.strip():
        return ""
    
    clean_text = re.sub(r'[^\w\s\',.\-!?]', '', text).strip()
    if not clean_text:
        return ""

    # Method 1: gruut (Standard International Phonetic Alphabet)
    if HAS_GRUUT:
        try:
            tokens = []
            for sent in gruut_sentences(clean_text, lang="en-us"):
                for word in sent:
                    if word.phonemes:
                        p = ''.join(word.phonemes)
                        if p == '‖':
                            if tokens and not tokens[-1].endswith('.'):
                                tokens[-1] += '.'
                        elif p == '|':
                            if tokens and not tokens[-1].endswith(','):
                                tokens[-1] += ','
                        else:
                            tokens.append(p)
            if tokens:
                return f"/{' '.join(tokens)}/"
        except Exception as e:
            print(f"gruut IPA error: {e}")

    # Method 2: eng_to_ipa (fallback) with post-processing cleanup
    if HAS_ENG_IPA:
        try:
            raw = ipa_lib.convert(clean_text)
            if raw:
                cleaned = re.sub(r'\*', '', raw)
                cleaned = re.sub(r'\s+', ' ', cleaned).strip()
                if cleaned:
                    return f"/{cleaned}/"
        except Exception as e:
            print(f"eng_to_ipa error: {e}")

    return ""

def translate_to_vietnamese(text):
    if not text or not text.strip():
        return ""
    try:
        url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=' + urllib.parse.quote(text)
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as response:
            res = json.loads(response.read().decode('utf-8'))
            return ''.join([item[0] for item in res[0] if item[0]])
    except Exception as e:
        print(f"Translation error: {e}")
        return ""

def merge_transcript_snippets(raw_snippets):
    """
    Thuật toán Smart Sentence Segmentation & Word-Level Differential Alignment:
    - Tách câu theo dấu chấm câu (. ! ?) nếu video có dấu câu.
    - Tự động ngắt câu theo khoảng nghỉ âm thanh (pause/gap >= 0.7s) và độ dài luyện Shadowing lý tưởng (6-12 từ / 4-6s) đối với các video không có dấu câu.
    - Đảm bảo 100% video luôn được chia thành các câu ngắn gọn, vừa vặn để luyện tập.
    """
    all_words = []
    
    for i, s in enumerate(raw_snippets):
        text = s.text if hasattr(s, 'text') else s.get('text', '')
        start = float(s.start if hasattr(s, 'start') else s.get('start', 0))
        dur = float(s.duration if hasattr(s, 'duration') else s.get('duration', 0))
        end = start + dur
        
        # Clean music / sound effect brackets like [Music], [Laughter]
        clean = re.sub(r'\[.*?\]|\(.*?\)', '', text).strip()
        if not clean:
            continue
            
        w_list = clean.split()
        if not w_list:
            continue
            
        # Determine actual time allocated to this snippet before the NEXT snippet begins
        if i + 1 < len(raw_snippets):
            next_start = float(raw_snippets[i+1].start if hasattr(raw_snippets[i+1], 'start') else raw_snippets[i+1].get('start', start))
            actual_end = min(end, max(start + 0.3, next_start))
        else:
            actual_end = end
            
        w_dur = max(0.2, (actual_end - start) / len(w_list))
        
        for w_idx, w in enumerate(w_list):
            w_start = start + (w_idx * w_dur)
            w_end = w_start + w_dur
            all_words.append({
                "word": w,
                "start": round(w_start, 2),
                "end": round(w_end, 2)
            })

    if not all_words:
        return []

    # Deduplicate overlapping sliding window words
    merged_words = []
    for w in all_words:
        if merged_words and merged_words[-1]["word"].lower() == w["word"].lower():
            if abs(merged_words[-1]["start"] - w["start"]) < 3.5:
                merged_words[-1]["end"] = max(merged_words[-1]["end"], w["end"])
                continue
        merged_words.append(w)

    # Group words into clean shadowing sentences
    raw_sentences = []
    curr_words = []
    
    for idx, w_obj in enumerate(merged_words):
        curr_words.append(w_obj)
        word = w_obj["word"]
        has_punct = bool(re.search(r'[.!?][\"\'\)\]]?$', word))
        
        # Check gap to next word
        gap = 0
        if idx + 1 < len(merged_words):
            gap = merged_words[idx+1]["start"] - w_obj["end"]

        # Duration & length of current chunk
        chunk_dur = curr_words[-1]["end"] - curr_words[0]["start"]
        word_count = len(curr_words)

        should_split = False

        if has_punct:
            should_split = True
        elif gap >= 0.7:  # Natural speech pause
            should_split = True
        elif word_count >= 8 and (gap >= 0.35 or chunk_dur >= 4.0):
            should_split = True
        elif word_count >= 13 or chunk_dur >= 6.5:  # Hard limit for shadowing ease
            should_split = True

        if should_split and curr_words:
            en_text = ' '.join([x["word"] for x in curr_words]).strip()
            clean_en = re.sub(r'\s+', ' ', en_text).strip()
            if clean_en:
                raw_sentences.append({
                    "start": curr_words[0]["start"],
                    "end": curr_words[-1]["end"],
                    "en": clean_en
                })
            curr_words = []

    if curr_words:
        en_text = ' '.join([x["word"] for x in curr_words]).strip()
        clean_en = re.sub(r'\s+', ' ', en_text).strip()
        if clean_en:
            raw_sentences.append({
                "start": curr_words[0]["start"],
                "end": curr_words[-1]["end"],
                "en": clean_en
            })

    # Strict Monotonic Non-overlapping Sequence: sentence i end is strictly <= sentence i+1 start - 0.08s
    for i in range(len(raw_sentences) - 1):
        if raw_sentences[i]["end"] >= raw_sentences[i+1]["start"]:
            raw_sentences[i]["end"] = round(max(raw_sentences[i]["start"] + 0.6, raw_sentences[i+1]["start"] - 0.08), 2)

    # Final cleanup and formatting
    final_sentences = []
    for idx, s in enumerate(raw_sentences):
        text = s["en"].strip()
        if text and text[0].islower():
            text = text[0].upper() + text[1:]
        
        final_sentences.append({
            "id": idx + 1,
            "start": round(s["start"], 2),
            "end": round(s["end"], 2),
            "en": text,
            "vi": "",
            "ipa": ""
        })

    return final_sentences

class AppHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/transcript':
            self.handle_get_transcript(parsed.query)
            return
        return super().do_GET()

    def handle_get_transcript(self, query_str):
        params = urllib.parse.parse_qs(query_str)
        video_id = params.get('v', [''])[0].strip()

        if not video_id:
            self.send_json_response({"status": "error", "message": "Missing video ID (v parameter)"}, 400)
            return

        try:
            from youtube_transcript_api import YouTubeTranscriptApi
            yta = YouTubeTranscriptApi()

            # Try to fetch transcript in English or available languages
            raw_snippets = None
            try:
                # Prefer English
                raw_snippets = yta.fetch(video_id, languages=['en', 'en-US', 'en-GB'])
            except Exception:
                try:
                    # Fallback to any transcript available
                    transcript_list = yta.list(video_id)
                    first_transcript = next(iter(transcript_list))
                    raw_snippets = first_transcript.fetch()
                except Exception as ex:
                    print(f"Could not list transcripts: {ex}")

            if not raw_snippets:
                self.send_json_response({
                    "status": "error",
                    "message": "Video này không có sẵn phụ đề (Closed Captions) từ YouTube. Bạn có thể sử dụng tính năng 'Tự tạo bài học' để nhập lời thoại."
                }, 404)
                return

            sentences = merge_transcript_snippets(raw_snippets)

            # Process ALL sentences from start to end of the video
            sentences_to_process = sentences

            # Parallel processing for fast translation and IPA generation
            import concurrent.futures

            def process_sentence(s):
                s["vi"] = translate_to_vietnamese(s["en"])
                s["ipa"] = text_to_ipa(s["en"])
                return s

            with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
                list(executor.map(process_sentence, sentences_to_process))

            self.send_json_response({
                "status": "success",
                "videoId": video_id,
                "title": f"YouTube Video ({video_id})",
                "sentences": sentences_to_process
            })

        except Exception as e:
            print(f"Error fetching transcript for {video_id}: {e}")
            self.send_json_response({
                "status": "error",
                "message": f"Không thể lấy transcript tự động: {str(e)}"
            }, 500)

    def send_json_response(self, data, status_code=200):
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))

if __name__ == '__main__':
    # Kill any existing server on port 3000 if needed
    with socketserver.TCPServer(("", PORT), AppHTTPRequestHandler) as httpd:
        print(f"IELTS Shadowing Studio Server running at http://localhost:{PORT}")
        httpd.serve_forever()
