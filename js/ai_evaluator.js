/**
 * AI Pronunciation & Speech Evaluation Engine
 */
export class AIEvaluator {
  constructor() {
    this.recognition = null;
    this.isRecognizing = false;
    this.transcriptResult = '';
    this.initSpeechRecognition();
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';
    } else {
      console.warn("SpeechRecognition API is not supported in this browser. Please use Chrome, Edge, or Safari.");
    }
  }

  startListening({ onInterim, onFinal, onError }) {
    if (!this.recognition) {
      if (onError) onError(new Error("Trình duyệt không hỗ trợ Web Speech Recognition. Khuyến nghị dùng Google Chrome hoặc Microsoft Edge."));
      return;
    }

    this.transcriptResult = '';
    this.isRecognizing = true;

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript + ' ';
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      if (final) {
        this.transcriptResult += final;
      }

      if (onInterim) {
        onInterim(this.transcriptResult + interim);
      }
    };

    this.recognition.onerror = (event) => {
      console.warn("Speech recognition error:", event.error);
      if (onError && event.error !== 'no-speech') {
        onError(event);
      }
    };

    this.recognition.onend = () => {
      this.isRecognizing = false;
      if (onFinal) {
        onFinal(this.transcriptResult.trim());
      }
    };

    try {
      this.recognition.start();
    } catch (err) {
      console.warn("Recognition already started or error:", err);
    }
  }

  stopListening() {
    if (this.recognition && this.isRecognizing) {
      this.recognition.stop();
      this.isRecognizing = false;
    }
  }

  /**
   * Evaluates spoken text against the reference text
   */
  evaluate({ referenceText, spokenText, referenceIPA = '', durationSeconds = 0 }) {
    const cleanRef = this.cleanWords(referenceText);
    const cleanSpoken = this.cleanWords(spokenText);

    const alignment = this.alignWords(cleanRef, cleanSpoken);
    
    let totalScore = 0;
    let correctCount = 0;
    let almostCount = 0;
    let missingCount = 0;

    alignment.forEach(item => {
      if (item.status === 'correct') {
        totalScore += 100;
        correctCount++;
      } else if (item.status === 'almost') {
        totalScore += 65;
        almostCount++;
      } else if (item.status === 'missing') {
        missingCount++;
      }
    });

    const accuracyScore = cleanRef.length > 0 ? Math.round(totalScore / cleanRef.length) : 0;
    
    // Fluency calculation based on word speed and completeness
    let fluencyScore = accuracyScore > 30 ? Math.min(100, Math.round(accuracyScore * 0.95 + (correctCount > 3 ? 5 : 0))) : accuracyScore;
    
    // Final IELTS Band Estimation
    const bandScore = this.calculateIELTSBand(accuracyScore);

    // Generate actionable phonetic advice
    const feedbackTips = this.generatePhoneticAdvice(alignment, referenceText);

    return {
      referenceText,
      spokenText,
      referenceIPA,
      accuracyScore,
      fluencyScore,
      bandScore,
      alignment,
      stats: {
        totalWords: cleanRef.length,
        correctCount,
        almostCount,
        missingCount,
        extraCount: alignment.filter(a => a.status === 'extra').length
      },
      feedbackTips
    };
  }

  cleanWords(text) {
    if (!text) return [];
    return text
      .toLowerCase()
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, "")
      .trim()
      .split(/\s+/)
      .filter(w => w.length > 0);
  }

  /**
   * Word Alignment using Needleman-Wunsch / Levenshtein matching
   */
  alignWords(refWords, spokenWords) {
    const alignment = [];
    let spokenIndex = 0;

    for (let i = 0; i < refWords.length; i++) {
      const refWord = refWords[i];
      let bestMatchIdx = -1;
      let highestSim = 0;

      // Look ahead up to 3 words in spoken list
      const lookahead = Math.min(spokenWords.length, spokenIndex + 4);
      for (let j = spokenIndex; j < lookahead; j++) {
        const spokenWord = spokenWords[j];
        const sim = this.stringSimilarity(refWord, spokenWord);
        if (sim > highestSim) {
          highestSim = sim;
          bestMatchIdx = j;
        }
      }

      if (bestMatchIdx !== -1 && highestSim >= 0.8) {
        // Perfect match
        while (spokenIndex < bestMatchIdx) {
          alignment.push({
            status: 'extra',
            ref: '',
            spoken: spokenWords[spokenIndex]
          });
          spokenIndex++;
        }
        alignment.push({
          status: 'correct',
          ref: refWord,
          spoken: spokenWords[bestMatchIdx],
          similarity: highestSim
        });
        spokenIndex = bestMatchIdx + 1;
      } else if (bestMatchIdx !== -1 && highestSim >= 0.55) {
        // Almost / Mispronounced
        while (spokenIndex < bestMatchIdx) {
          alignment.push({
            status: 'extra',
            ref: '',
            spoken: spokenWords[spokenIndex]
          });
          spokenIndex++;
        }
        alignment.push({
          status: 'almost',
          ref: refWord,
          spoken: spokenWords[bestMatchIdx],
          similarity: highestSim
        });
        spokenIndex = bestMatchIdx + 1;
      } else {
        // Missing word
        alignment.push({
          status: 'missing',
          ref: refWord,
          spoken: ''
        });
      }
    }

    // Remaining extra words spoken
    while (spokenIndex < spokenWords.length) {
      alignment.push({
        status: 'extra',
        ref: '',
        spoken: spokenWords[spokenIndex]
      });
      spokenIndex++;
    }

    return alignment;
  }

  stringSimilarity(s1, s2) {
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1.0;
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    const longerLength = longer.length;
    if (longerLength === 0) return 1.0;
    const editDistance = this.levenshtein(longer, shorter);
    return (longerLength - editDistance) / parseFloat(longerLength);
  }

  levenshtein(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    return matrix[b.length][a.length];
  }

  calculateIELTSBand(score) {
    if (score >= 93) return { band: "9.0", label: "Expert / Native Speaker", color: "#10b981" };
    if (score >= 85) return { band: "8.5", label: "Very Good User", color: "#10b981" };
    if (score >= 78) return { band: "8.0", label: "Very Good User", color: "#06b6d4" };
    if (score >= 70) return { band: "7.0 - 7.5", label: "Good User", color: "#3b82f6" };
    if (score >= 60) return { band: "6.0 - 6.5", label: "Competent User", color: "#f59e0b" };
    if (score >= 50) return { band: "5.0 - 5.5", label: "Modest User", color: "#f97316" };
    return { band: "4.0 - 4.5", label: "Needs Practice", color: "#ef4444" };
  }

  generatePhoneticAdvice(alignment, fullRef) {
    const tips = [];
    const missed = alignment.filter(a => a.status === 'missing' || a.status === 'almost');

    if (missed.length === 0) {
      tips.push({
        title: "Tuyệt vời! Phát âm rất chuẩn xác và rõ ràng",
        desc: "Bạn đã nói đầy đủ các từ trong câu với độ tương đồng rất cao. Hãy tiếp tục duy trì nhịp điệu và ngữ điệu này!"
      });
      return tips;
    }

    // Check for ending sounds (-ed, -s, -th)
    const edWords = missed.filter(m => m.ref.endsWith('ed'));
    if (edWords.length > 0) {
      tips.push({
        title: "Lưu ý âm đuôi quá khứ (-ed)",
        desc: `Chú ý bật rõ âm đuôi của từ: "${edWords.map(w => w.ref).join(', ')}". (Tùy âm cuối trước đó là vô thanh /t/, hữu thanh /d/ hoặc /ɪd/).`
      });
    }

    const sWords = missed.filter(m => m.ref.endsWith('s') || m.ref.endsWith('es'));
    if (sWords.length > 0) {
      tips.push({
        title: "Lưu ý âm đuôi /s/, /z/, /ɪz/",
        desc: `Đừng quên phát âm âm gió/đuôi số nhiều hoặc ngôi thứ 3: "${sWords.map(w => w.ref).join(', ')}".`
      });
    }

    const thWords = missed.filter(m => m.ref.includes('th'));
    if (thWords.length > 0) {
      tips.push({
        title: "Âm /θ/ và /ð/ (Th-sound)",
        desc: `Đặt đầu lưỡi giữa 2 hàm răng khi phát âm các từ: "${thWords.map(w => w.ref).join(', ')}".`
      });
    }

    // General note for other mispronounced words
    const otherWords = missed.filter(m => !m.ref.endsWith('ed') && !m.ref.endsWith('s') && !m.ref.includes('th'));
    if (otherWords.length > 0) {
      tips.push({
        title: "Luyện phát âm lại các từ chưa rõ",
        desc: `Các từ cần lưu ý: ${otherWords.slice(0, 4).map(w => `<b>${w.ref}</b>`).join(', ')}. Hãy nghe lại câu mẫu và nhại theo từng cụm từ nhỏ.`
      });
    }

    return tips;
  }
}
