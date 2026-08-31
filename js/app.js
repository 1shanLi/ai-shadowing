import { SAMPLE_LESSONS } from './sample_data.js';
import { YouTubePlayerManager } from './youtube_player.js';
import { TranscriptManager } from './transcript_manager.js';
import { AudioRecorder } from './audio_recorder.js';
import { AIEvaluator } from './ai_evaluator.js';

class IELTSShadowingApp {
  constructor() {
    this.currentLesson = null;
    this.activeSentence = null;
    this.isPlayingNative = false;
    this.isRecording = false;

    this.initElements();
    this.initModules();
    this.bindEvents();
    this.restoreOrInitState();
    this.updateHistoryBadge();
  }

  initElements() {
    // Top Bar & Controls
    this.themeToggleBtn = document.getElementById('themeToggleBtn');
    this.samplePillsContainer = document.getElementById('samplePillsContainer');
    this.youtubeUrlInput = document.getElementById('youtubeUrlInput');
    this.btnLoadUrl = document.getElementById('btnLoadUrl');
    this.btnOpenHistoryModal = document.getElementById('btnOpenHistoryModal');
    this.historyCountBadge = document.getElementById('historyCountBadge');

    // Video & Player Controls
    this.videoPlaceholder = document.getElementById('videoPlaceholder');
    this.videoIframeContainer = document.getElementById('youtubePlayerIframe');
    this.playbackSpeedSelect = document.getElementById('playbackSpeedSelect');
    this.autoPauseCheckbox = document.getElementById('autoPauseCheckbox');
    this.btnPlayPause = document.getElementById('btnPlayPause');
    this.lessonTitleEl = document.getElementById('currentLessonTitle');
    this.lessonCategoryEl = document.getElementById('currentLessonCategory');

    // Transcript Controls
    this.toggleViCheckbox = document.getElementById('toggleViCheckbox');
    this.toggleIpaCheckbox = document.getElementById('toggleIpaCheckbox');
    this.autoScrollCheckbox = document.getElementById('autoScrollCheckbox');
    this.maskModeCheckbox = document.getElementById('maskModeCheckbox');
    this.transcriptSearchInput = document.getElementById('transcriptSearchInput');

    // Shadowing Practice Modal / Studio
    this.shadowModal = document.getElementById('shadowPracticeModal');
    this.btnCloseModal = document.getElementById('btnCloseShadowModal');
    this.modalSentenceEn = document.getElementById('modalSentenceEn');
    this.modalSentenceIpa = document.getElementById('modalSentenceIpa');
    this.modalSentenceVi = document.getElementById('modalSentenceVi');
    this.modalTimingText = document.getElementById('modalTimingText');
    this.btnTrimStartMinus = document.getElementById('btnTrimStartMinus');
    this.btnTrimStartPlus = document.getElementById('btnTrimStartPlus');
    this.btnTrimEndMinus = document.getElementById('btnTrimEndMinus');
    this.btnTrimEndPlus = document.getElementById('btnTrimEndPlus');
    this.btnPlayNative = document.getElementById('btnPlayNative');
    this.btnPlayTTS = document.getElementById('btnPlayTTS');
    this.btnRecord = document.getElementById('btnRecord');
    this.btnPlayUser = document.getElementById('btnPlayUser');
    this.recordingStatus = document.getElementById('recordingStatus');
    this.liveSpeechText = document.getElementById('liveSpeechText');

    // AI Evaluation Result Elements
    this.aiResultCard = document.getElementById('aiResultCard');
    this.scoreBandBadge = document.getElementById('scoreBandBadge');
    this.scoreAccuracyText = document.getElementById('scoreAccuracyText');
    this.scoreFluencyText = document.getElementById('scoreFluencyText');
    this.wordDiffContainer = document.getElementById('wordDiffContainer');
    this.aiTipsList = document.getElementById('aiTipsList');
    this.btnNextSentence = document.getElementById('btnNextSentence');
    this.btnPrevSentence = document.getElementById('btnPrevSentence');

    // Lesson History Modal Elements
    this.historyModal = document.getElementById('historyLessonsModal');
    this.btnCloseHistoryModal = document.getElementById('btnCloseHistoryModal');
    this.historyListContainer = document.getElementById('historyListContainer');
    this.btnClearAllHistory = document.getElementById('btnClearAllHistory');
    this.historyTotalInfo = document.getElementById('historyTotalInfo');
  }

  initModules() {
    this.transcriptManager = new TranscriptManager({
      containerId: 'transcriptList',
      onSentenceClick: (sentence, index, loop) => {
        this.player.playSegment(sentence.start, sentence.end, loop);
      },
      onPracticeSentence: (sentence, index) => {
        this.openShadowingStudio(sentence, index);
      }
    });

    this.player = new YouTubePlayerManager({
      containerId: 'youtubePlayerIframe',
      onTimeUpdate: (currentTime) => {
        this.transcriptManager.updateActiveTime(currentTime);
      },
      onStateChange: (state) => {
        if (state === 1) { // Playing
          this.btnPlayPause.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
            <span>Tạm dừng</span>
          `;
        } else {
          this.btnPlayPause.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>Phát video</span>
          `;
        }
      },
      onReady: () => {
        console.log('YouTube Player is ready');
      }
    });

    this.recorder = new AudioRecorder({
      canvasId: 'waveformCanvas'
    });

    this.aiEvaluator = new AIEvaluator();
  }

  bindEvents() {
    // Theme toggle
    this.themeToggleBtn.addEventListener('click', () => this.toggleTheme());

    // Render sample lesson selector pills
    this.renderSamplePills();

    // YouTube URL Input Load
    this.btnLoadUrl.addEventListener('click', () => {
      const url = this.youtubeUrlInput.value.trim();
      if (!url) return;
      this.handleYouTubeUrlInput(url);
    });
    this.youtubeUrlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.btnLoadUrl.click();
    });

    // Playback controls
    this.btnPlayPause.addEventListener('click', () => {
      if (this.player.isReady) {
        if (this.player.player && this.player.player.getPlayerState() === 1) {
          this.player.pause();
        } else {
          this.player.play();
        }
      }
    });

    this.playbackSpeedSelect.addEventListener('change', (e) => {
      this.player.setPlaybackRate(parseFloat(e.target.value));
    });

    this.autoPauseCheckbox.addEventListener('change', (e) => {
      this.player.setAutoPauseAtSegmentEnd(e.target.checked);
    });

    // Transcript toggles
    this.toggleViCheckbox.addEventListener('change', (e) => {
      this.transcriptManager.toggleVietnamese(e.target.checked);
    });

    this.toggleIpaCheckbox.addEventListener('change', (e) => {
      this.transcriptManager.toggleIPA(e.target.checked);
    });

    this.autoScrollCheckbox.addEventListener('change', (e) => {
      this.transcriptManager.toggleAutoScroll(e.target.checked);
    });

    this.maskModeCheckbox.addEventListener('change', (e) => {
      this.transcriptManager.toggleKeywordMask(e.target.checked);
    });

    this.transcriptSearchInput.addEventListener('input', (e) => {
      this.transcriptManager.search(e.target.value);
    });

    // Shadowing Studio Modal Events
    this.btnCloseModal.addEventListener('click', () => this.closeShadowingStudio());
    this.btnPlayNative.addEventListener('click', () => this.playCurrentSentenceNative());
    this.btnPlayTTS.addEventListener('click', () => this.playCurrentSentenceTTS());
    this.btnRecord.addEventListener('click', () => this.toggleRecording());
    this.btnPlayUser.addEventListener('click', () => this.playUserRecording());

    // Time Fine-Tuning Events
    this.btnTrimStartMinus.addEventListener('click', () => this.adjustSentenceTiming(-0.2, 0));
    this.btnTrimStartPlus.addEventListener('click', () => this.adjustSentenceTiming(0.2, 0));
    this.btnTrimEndMinus.addEventListener('click', () => this.adjustSentenceTiming(0, -0.2));
    this.btnTrimEndPlus.addEventListener('click', () => this.adjustSentenceTiming(0, 0.2));

    this.btnNextSentence.addEventListener('click', () => this.navigateSentence(1));
    this.btnPrevSentence.addEventListener('click', () => this.navigateSentence(-1));

    // Lesson History Modal Events
    this.btnOpenHistoryModal.addEventListener('click', () => {
      this.renderHistory();
      this.historyModal.classList.add('active');
    });
    this.btnCloseHistoryModal.addEventListener('click', () => {
      this.historyModal.classList.remove('active');
    });
    this.btnClearAllHistory.addEventListener('click', () => this.clearAllHistory());
  }

  toggleTheme() {
    const isDark = document.body.classList.toggle('dark-theme');
    this.themeToggleBtn.innerHTML = isDark
      ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
      : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  }

  renderSamplePills() {
    if (!this.samplePillsContainer) return;
    this.samplePillsContainer.innerHTML = '';
    SAMPLE_LESSONS.forEach((lesson, index) => {
      const btn = document.createElement('button');
      btn.className = `sample-pill ${index === 0 ? 'active' : ''}`;
      btn.innerHTML = `<span>${lesson.category}</span> ${lesson.title}`;
      btn.addEventListener('click', () => {
        this.samplePillsContainer.querySelectorAll('.sample-pill').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        this.loadSampleLesson(lesson);
      });
      this.samplePillsContainer.appendChild(btn);
    });
  }

  restoreOrInitState() {
    try {
      const savedLesson = localStorage.getItem('ielts_current_lesson');
      const savedUrl = localStorage.getItem('ielts_last_url');
      if (savedUrl && this.youtubeUrlInput) {
        this.youtubeUrlInput.value = savedUrl;
      }
      if (savedLesson) {
        const lesson = JSON.parse(savedLesson);
        if (lesson && lesson.youtubeId && lesson.sentences && lesson.sentences.length > 0) {
          this.loadSampleLesson(lesson, false);
          return;
        }
      }
    } catch (err) {
      console.warn("Could not restore saved lesson:", err);
    }
    this.showEmptyState();
  }

  showEmptyState() {
    this.currentLesson = null;
    if (this.videoPlaceholder) this.videoPlaceholder.style.display = 'flex';
    if (this.videoIframeContainer) this.videoIframeContainer.style.display = 'none';
    if (this.btnPlayPause) this.btnPlayPause.disabled = true;
    if (this.lessonTitleEl) this.lessonTitleEl.textContent = 'Chưa có video được chọn';
    if (this.lessonCategoryEl) this.lessonCategoryEl.textContent = 'Vui lòng import video';
    this.transcriptManager.setSentences([]);
  }

  loadSampleLesson(lesson, saveToStorage = true) {
    this.currentLesson = lesson;
    if (this.videoPlaceholder) {
      this.videoPlaceholder.style.display = 'none';
      this.videoPlaceholder.classList.add('hidden');
    }
    if (this.videoIframeContainer) this.videoIframeContainer.style.display = 'block';
    if (this.btnPlayPause) this.btnPlayPause.disabled = false;

    this.lessonTitleEl.textContent = lesson.title;
    this.lessonCategoryEl.textContent = lesson.category;

    // Load Video
    this.player.loadVideo(lesson.youtubeId);

    // Load Transcripts
    this.transcriptManager.setSentences(lesson.sentences);

    // Persist to localStorage
    if (saveToStorage) {
      this.saveToHistory(lesson);
      try {
        localStorage.setItem('ielts_current_lesson', JSON.stringify(lesson));
        if (this.youtubeUrlInput && this.youtubeUrlInput.value.trim()) {
          localStorage.setItem('ielts_last_url', this.youtubeUrlInput.value.trim());
        } else if (lesson.youtubeId) {
          localStorage.setItem('ielts_last_url', `https://www.youtube.com/watch?v=${lesson.youtubeId}`);
        }
      } catch (e) {
        console.warn("LocalStorage save error:", e);
      }
    }
  }

  extractYouTubeId(url) {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : url;
  }

  async handleYouTubeUrlInput(url) {
    const videoId = this.extractYouTubeId(url);
    if (!videoId) {
      alert("Đường dẫn YouTube không hợp lệ. Vui lòng thử lại!");
      return;
    }

    // Check if it matches an existing sample
    const matchedSample = SAMPLE_LESSONS.find(s => s.youtubeId === videoId);
    if (matchedSample) {
      this.loadSampleLesson(matchedSample);
      return;
    }

    // Immediately show video player and load video
    if (this.videoPlaceholder) {
      this.videoPlaceholder.style.display = 'none';
      this.videoPlaceholder.classList.add('hidden');
    }
    if (this.videoIframeContainer) this.videoIframeContainer.style.display = 'block';
    if (this.btnPlayPause) this.btnPlayPause.disabled = false;
    this.player.loadVideo(videoId);

    // Show loading state on button
    const originalBtnHtml = this.btnLoadUrl.innerHTML;
    this.btnLoadUrl.disabled = true;
    this.btnLoadUrl.innerHTML = `
      <svg class="spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      <span>Đang tạo Transcript...</span>
    `;

    this.lessonTitleEl.textContent = `YouTube Video: ${videoId}`;
    this.lessonCategoryEl.textContent = "YouTube AI Import";

    try {
      const response = await fetch(`/api/transcript?v=${encodeURIComponent(videoId)}`);
      const data = await response.json();

      if (data.status === 'success' && data.sentences && data.sentences.length > 0) {
        const customLesson = {
          id: `yt-${videoId}`,
          title: `YouTube Video: ${videoId}`,
          category: "YouTube AI Transcript (Song ngữ)",
          youtubeId: videoId,
          sentences: data.sentences
        };

        this.loadSampleLesson(customLesson);
      } else {
        alert(data.message || "Video này không có sẵn phụ đề tự động trên YouTube. Bạn vẫn có thể xem video bình thường!");
      }
    } catch (err) {
      console.error("Transcript fetch error:", err);
      alert("Đã xảy ra lỗi khi tạo phụ đề song ngữ. Vui lòng kiểm tra lại kết nối mạng!");
    } finally {
      this.btnLoadUrl.disabled = false;
      this.btnLoadUrl.innerHTML = originalBtnHtml;
    }
  }

  getHistory() {
    try {
      const data = localStorage.getItem('ielts_history_lessons');
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn("Error reading history:", e);
      return [];
    }
  }

  saveToHistory(lesson) {
    if (!lesson || !lesson.youtubeId) return;
    let history = this.getHistory();
    // Remove duplicate by youtubeId to push the newest to front
    history = history.filter(item => item.youtubeId !== lesson.youtubeId);

    history.unshift({
      id: lesson.id || `yt-${lesson.youtubeId}`,
      youtubeId: lesson.youtubeId,
      title: lesson.title || `YouTube Video (${lesson.youtubeId})`,
      category: lesson.category || "YouTube AI Import",
      sentences: lesson.sentences || [],
      sentenceCount: (lesson.sentences && lesson.sentences.length) || 0,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
      timestamp: Date.now()
    });

    // Keep max 50 recent lessons
    if (history.length > 50) history = history.slice(0, 50);

    try {
      localStorage.setItem('ielts_history_lessons', JSON.stringify(history));
    } catch (e) {
      console.warn("Error writing history:", e);
    }

    this.updateHistoryBadge();
  }

  updateHistoryBadge() {
    const history = this.getHistory();
    if (this.historyCountBadge) {
      if (history.length > 0) {
        this.historyCountBadge.style.display = 'inline-flex';
        this.historyCountBadge.textContent = history.length;
      } else {
        this.historyCountBadge.style.display = 'none';
      }
    }
  }

  renderHistory() {
    if (!this.historyListContainer) return;
    const history = this.getHistory();
    if (this.historyTotalInfo) {
      this.historyTotalInfo.textContent = `${history.length} bài học đã lưu`;
    }

    if (history.length === 0) {
      this.historyListContainer.innerHTML = `
        <div class="empty-history-box">
          <div class="empty-icon">📂</div>
          <h4 style="margin: 0 0 0.4rem 0; color: var(--text-primary); font-size: 1rem;">Chưa có bài học nào trong lịch sử</h4>
          <p style="margin: 0; font-size: 0.85rem; color: var(--text-secondary);">Dán đường link YouTube vào thanh tìm kiếm ở trên để lưu bài học đầu tiên!</p>
        </div>
      `;
      return;
    }

    this.historyListContainer.innerHTML = '';
    history.forEach(item => {
      const card = document.createElement('div');
      card.className = 'history-card-item';
      
      const thumbUrl = `https://img.youtube.com/vi/${item.youtubeId}/mqdefault.jpg`;
      const count = item.sentenceCount || (item.sentences ? item.sentences.length : 0);

      card.innerHTML = `
        <div class="history-thumb-wrap" title="Nhấn để học bài này" style="cursor: pointer;">
          <img src="${thumbUrl}" alt="${item.title}" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300&auto=format&fit=crop&q=60'">
          <div class="history-thumb-play">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </div>
        </div>
        <div class="history-details">
          <div class="history-title" title="${item.title}">${item.title}</div>
          <div class="history-meta-row">
            <span class="history-badge">📜 ${count} câu thoại</span>
            <span>🕒 ${item.createdAt || 'Gần đây'}</span>
          </div>
        </div>
        <div class="history-actions-row">
          <button class="btn-primary btn-load-history" style="padding: 0.35rem 0.85rem; font-size: 0.8rem;" title="Mở bài học này để luyện tập">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>Học ngay</span>
          </button>
          <button class="btn-delete-history" title="Xóa bài học này khỏi lịch sử">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;

      // Event: Load lesson
      card.querySelector('.btn-load-history').addEventListener('click', () => {
        this.loadHistoryLesson(item);
      });
      card.querySelector('.history-thumb-wrap').addEventListener('click', () => {
        this.loadHistoryLesson(item);
      });

      // Event: Delete single lesson
      card.querySelector('.btn-delete-history').addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteHistoryItem(item.youtubeId, item.title);
      });

      this.historyListContainer.appendChild(card);
    });
  }

  loadHistoryLesson(item) {
    this.loadSampleLesson(item, true);
    if (this.youtubeUrlInput) {
      this.youtubeUrlInput.value = `https://www.youtube.com/watch?v=${item.youtubeId}`;
    }
    this.historyModal.classList.remove('active');
  }

  deleteHistoryItem(youtubeId, title = "") {
    const lessonName = title ? `"${title}"` : "bài học này";
    if (!confirm(`Bạn có chắc chắn muốn xóa ${lessonName} khỏi danh sách lịch sử?`)) {
      return;
    }
    let history = this.getHistory();
    history = history.filter(item => item.youtubeId !== youtubeId);
    try {
      localStorage.setItem('ielts_history_lessons', JSON.stringify(history));
    } catch (e) {
      console.warn(e);
    }
    this.updateHistoryBadge();
    this.renderHistory();
  }

  clearAllHistory() {
    const history = this.getHistory();
    if (history.length === 0) return;
    if (confirm("Bạn có chắc chắn muốn xóa toàn bộ danh sách lịch sử bài học đã lưu?")) {
      try {
        localStorage.removeItem('ielts_history_lessons');
      } catch (e) {
        console.warn(e);
      }
      this.updateHistoryBadge();
      this.renderHistory();
    }
  }

  openShadowingStudio(sentence, index) {
    this.activeSentence = sentence;
    this.activeSentenceIndex = index;

    this.modalSentenceEn.textContent = sentence.en;
    this.modalSentenceIpa.textContent = sentence.ipa || "—";
    this.modalSentenceVi.textContent = sentence.vi || "";
    this.renderModalTiming();

    // Reset studio state
    this.btnPlayUser.disabled = true;
    this.aiResultCard.style.display = 'none';
    this.liveSpeechText.textContent = 'Nhấn nút Micro và nói theo câu mẫu để AI chấm điểm...';
    this.recordingStatus.textContent = 'Sẵn sàng';
    this.recordingStatus.className = 'status-tag ready';

    this.shadowModal.classList.add('active');

    // Auto play native model sentence once
    this.playCurrentSentenceNative();
  }

  renderModalTiming() {
    if (!this.activeSentence || !this.modalTimingText) return;
    const s = this.activeSentence;
    const formatSec = (sec) => {
      const m = Math.floor(sec / 60);
      const rem = (sec % 60).toFixed(2);
      return `${String(m).padStart(2, '0')}:${rem.padStart(5, '0')}`;
    };
    const dur = (s.end - s.start).toFixed(2);
    this.modalTimingText.textContent = `${formatSec(s.start)} - ${formatSec(s.end)} (${dur}s)`;
  }

  adjustSentenceTiming(deltaStart, deltaEnd) {
    if (!this.activeSentence) return;
    if (deltaStart !== 0) {
      this.activeSentence.start = Math.max(0, parseFloat((this.activeSentence.start + deltaStart).toFixed(2)));
    }
    if (deltaEnd !== 0) {
      this.activeSentence.end = Math.max(this.activeSentence.start + 0.3, parseFloat((this.activeSentence.end + deltaEnd).toFixed(2)));
    }

    this.renderModalTiming();

    // Show temporary "✓ Đã lưu" badge next to timing
    if (this.modalTimingText) {
      const originalText = this.modalTimingText.textContent;
      this.modalTimingText.style.color = '#10b981'; // vibrant green
      setTimeout(() => {
        if (this.modalTimingText) {
          this.modalTimingText.style.color = 'var(--text-primary)';
        }
      }, 700);
    }

    // Update sentence in transcript manager & localStorage
    if (this.currentLesson && this.currentLesson.sentences) {
      this.transcriptManager.setSentences(this.currentLesson.sentences);
      try {
        localStorage.setItem('ielts_current_lesson', JSON.stringify(this.currentLesson));
      } catch (e) {
        console.warn("Storage save error:", e);
      }
    }

    // Immediately play the adjusted audio cut
    this.playCurrentSentenceNative();
  }

  closeShadowingStudio() {
    this.shadowModal.classList.remove('active');
    this.stopRecordingIfActive();
    this.player.pause();
  }

  playCurrentSentenceNative() {
    if (!this.activeSentence) return;
    this.btnPlayNative.classList.add('playing');
    this.player.playSegment(this.activeSentence.start, this.activeSentence.end, false, () => {
      this.btnPlayNative.classList.remove('playing');
    }, true); // pauseAtEnd = true: luôn dừng video khi hết câu
  }

  playCurrentSentenceTTS() {
    if (!this.activeSentence || !this.activeSentence.en) return;
    if (!('speechSynthesis' in window)) {
      alert("Trình duyệt của bạn không hỗ trợ Web Speech Synthesis.");
      return;
    }

    // Stop previous speech if any
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(this.activeSentence.en);
    utterance.lang = 'en-US';
    utterance.rate = 0.92; // Natural, slightly deliberate for optimal shadowing
    utterance.pitch = 1.0;

    // Pick best English voice if available
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Daniel')));
    if (enVoice) {
      utterance.voice = enVoice;
    }

    this.btnPlayTTS.classList.add('playing');
    utterance.onend = () => {
      this.btnPlayTTS.classList.remove('playing');
    };
    utterance.onerror = () => {
      this.btnPlayTTS.classList.remove('playing');
    };

    window.speechSynthesis.speak(utterance);
  }

  async toggleRecording() {
    if (this.isRecording) {
      await this.stopRecordingSession();
    } else {
      await this.startRecordingSession();
    }
  }

  async startRecordingSession() {
    try {
      this.isRecording = true;
      this.btnRecord.classList.add('recording');
      this.btnRecord.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12"/></svg>
        <span>Dừng & Chấm điểm</span>
      `;
      this.recordingStatus.textContent = 'Đang thu âm... Hãy nói câu tiếng Anh!';
      this.recordingStatus.className = 'status-tag recording';
      this.liveSpeechText.textContent = 'Đang lắng nghe giọng nói của bạn...';
      this.aiResultCard.style.display = 'none';

      // Start Web Audio recording
      await this.recorder.startRecording();

      // Start Web Speech recognition
      this.aiEvaluator.startListening({
        onInterim: (text) => {
          this.liveSpeechText.textContent = text || 'Đang nhận diện...';
        },
        onFinal: (finalText) => {
          this.liveSpeechText.textContent = finalText;
        },
        onError: (err) => {
          console.warn('Speech error:', err);
        }
      });
    } catch (err) {
      console.error(err);
      alert("Không thể truy cập Microphone. Vui lòng cấp quyền Micro trên trình duyệt để ghi âm!");
      this.isRecording = false;
      this.btnRecord.classList.remove('recording');
    }
  }

  async stopRecordingSession() {
    this.isRecording = false;
    this.btnRecord.classList.remove('recording');
    this.btnRecord.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
      <span>Thu âm lại</span>
    `;
    this.recordingStatus.textContent = 'Đang xử lý & Chấm điểm AI...';
    this.recordingStatus.className = 'status-tag analyzing';

    this.aiEvaluator.stopListening();
    const recordResult = await this.recorder.stopRecording();
    if (recordResult) {
      this.btnPlayUser.disabled = false;
    }

    // Slight delay for speech recognition to finalize text
    setTimeout(() => {
      this.performAIEvaluation();
    }, 400);
  }

  stopRecordingIfActive() {
    if (this.isRecording) {
      this.isRecording = false;
      this.btnRecord.classList.remove('recording');
      this.aiEvaluator.stopListening();
      this.recorder.stopRecording();
    }
  }

  performAIEvaluation() {
    const spokenText = this.liveSpeechText.textContent.trim();
    if (!spokenText || spokenText.includes('Đang lắng nghe') || spokenText.includes('Nhấn nút Micro')) {
      this.recordingStatus.textContent = 'Không nhận diện được giọng nói rõ ràng. Hãy thử lại!';
      this.recordingStatus.className = 'status-tag error';
      return;
    }

    this.recordingStatus.textContent = 'Hoàn tất chấm điểm!';
    this.recordingStatus.className = 'status-tag success';

    const evaluation = this.aiEvaluator.evaluate({
      referenceText: this.activeSentence.en,
      spokenText: spokenText,
      referenceIPA: this.activeSentence.ipa
    });

    this.displayAIEvaluation(evaluation);
  }

  displayAIEvaluation(evaluation) {
    this.aiResultCard.style.display = 'block';

    // Band score & accuracy
    const bandInfo = evaluation.bandScore;
    this.scoreBandBadge.textContent = `IELTS Band ${bandInfo.band}`;
    this.scoreBandBadge.style.backgroundColor = bandInfo.color;

    this.scoreAccuracyText.textContent = `${evaluation.accuracyScore}%`;
    this.scoreFluencyText.textContent = `${evaluation.fluencyScore}%`;

    // Word diff visualization
    this.wordDiffContainer.innerHTML = '';
    evaluation.alignment.forEach(item => {
      const chip = document.createElement('span');
      chip.className = `word-chip ${item.status}`;
      
      if (item.status === 'correct') {
        chip.innerHTML = `${item.ref} <span class="chip-icon">✓</span>`;
        chip.title = "Phát âm chuẩn xác";
      } else if (item.status === 'almost') {
        chip.innerHTML = `${item.ref} <span class="chip-sub">(${item.spoken})</span>`;
        chip.title = `Chưa chuẩn xác (Nghe thành: ${item.spoken})`;
      } else if (item.status === 'missing') {
        chip.innerHTML = `<del>${item.ref}</del>`;
        chip.title = "Bị thiếu hoặc bỏ qua từ này";
      } else if (item.status === 'extra') {
        chip.innerHTML = `+${item.spoken}`;
        chip.title = "Từ nói thừa";
      }
      this.wordDiffContainer.appendChild(chip);
    });

    // AI Tips
    this.aiTipsList.innerHTML = '';
    evaluation.feedbackTips.forEach(tip => {
      const tipItem = document.createElement('li');
      tipItem.className = 'ai-tip-item';
      tipItem.innerHTML = `
        <div class="tip-title">💡 ${tip.title}</div>
        <div class="tip-desc">${tip.desc}</div>
      `;
      this.aiTipsList.appendChild(tipItem);
    });
  }

  playUserRecording() {
    this.btnPlayUser.classList.add('playing');
    this.recorder.playRecordedAudio(() => {
      this.btnPlayUser.classList.remove('playing');
    });
  }

  navigateSentence(direction) {
    if (!this.currentLesson || !this.currentLesson.sentences) return;
    const newIndex = this.activeSentenceIndex + direction;
    if (newIndex >= 0 && newIndex < this.currentLesson.sentences.length) {
      const nextSentence = this.currentLesson.sentences[newIndex];
      this.openShadowingStudio(nextSentence, newIndex);
    }
  }
}

// Start application when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  window.app = new IELTSShadowingApp();
});
