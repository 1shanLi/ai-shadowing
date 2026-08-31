/**
 * Transcript Manager: Real-time Bilingual Sync, Auto-scroll & Sentence Controls
 */
export class TranscriptManager {
  constructor({ containerId, onSentenceClick, onPracticeSentence }) {
    this.container = document.getElementById(containerId);
    this.onSentenceClick = onSentenceClick || (() => {});
    this.onPracticeSentence = onPracticeSentence || (() => {});

    this.sentences = [];
    this.activeSentenceIndex = -1;
    this.showVietnamese = true;
    this.showIPA = true;
    this.autoScrollEnabled = true;
    this.keywordMaskMode = false; // For shadowing challenge
  }

  setSentences(sentences) {
    this.sentences = sentences || [];
    this.activeSentenceIndex = -1;
    this.render();
  }

  updateActiveTime(currentTime) {
    if (!this.sentences || this.sentences.length === 0) return;

    let foundIndex = -1;

    // First: try exact match (currentTime falls within a sentence's range)
    for (let i = 0; i < this.sentences.length; i++) {
      const s = this.sentences[i];
      if (currentTime >= s.start - 0.15 && currentTime <= s.end + 0.5) {
        foundIndex = i;
        break;
      }
    }

    // If no exact match (user seeked to a gap), find the nearest sentence before currentTime
    if (foundIndex === -1) {
      for (let i = this.sentences.length - 1; i >= 0; i--) {
        if (this.sentences[i].start <= currentTime + 0.5) {
          foundIndex = i;
          break;
        }
      }
    }

    // If currentTime is before all sentences, highlight the first one
    if (foundIndex === -1 && currentTime < this.sentences[0].start + 2) {
      foundIndex = 0;
    }

    if (foundIndex !== this.activeSentenceIndex) {
      this.activeSentenceIndex = foundIndex;
      this.highlightActiveSentence(foundIndex);
    }
  }

  highlightActiveSentence(index) {
    const allCards = this.container.querySelectorAll('.transcript-item');
    allCards.forEach((card, i) => {
      if (i === index) {
        card.classList.add('active');
        if (this.autoScrollEnabled) {
          // Calculate relative offset to center the active card smoothly inside the transcript container
          const containerRect = this.container.getBoundingClientRect();
          const cardRect = card.getBoundingClientRect();
          const offset = (cardRect.top - containerRect.top) + this.container.scrollTop - (this.container.clientHeight / 2) + (card.clientHeight / 2);
          this.container.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
        }
      } else {
        card.classList.remove('active');
      }
    });
  }

  render() {
    if (!this.container) return;

    if (!this.sentences || this.sentences.length === 0) {
      this.container.innerHTML = `
        <div class="empty-transcript">
          <div class="empty-icon">📜</div>
          <h3>Vui lòng import transcript</h3>
          <p>Dán đường dẫn YouTube ở thanh công cụ phía trên để AI tự động tạo phụ đề song ngữ và phiên âm IPA.</p>
        </div>
      `;
      return;
    }

    this.container.innerHTML = '';

    this.sentences.forEach((sentence, index) => {
      const itemEl = document.createElement('div');
      itemEl.className = `transcript-item ${index === this.activeSentenceIndex ? 'active' : ''}`;
      itemEl.dataset.index = index;
      itemEl.dataset.start = sentence.start;
      itemEl.dataset.end = sentence.end;

      const formatTime = (sec) => {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
      };

      // Process english text for keyword masking if enabled
      let displayEn = sentence.en;
      if (this.keywordMaskMode) {
        displayEn = sentence.en.split(' ').map((w, idx) => (idx % 2 === 1 ? '____' : w)).join(' ');
      }

      itemEl.innerHTML = `
        <div class="transcript-header">
          <span class="time-badge">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            ${formatTime(sentence.start)} - ${formatTime(sentence.end)}
          </span>
          <div class="item-actions">
            <button class="btn-icon-sm btn-play-sentence" title="Nghe câu này">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </button>
            <button class="btn-icon-sm btn-loop-sentence" title="Lặp lại câu">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
            </button>
            <button class="btn-practice-badge btn-shadow-now" title="Luyện phát âm câu này">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
              Luyện nói
            </button>
          </div>
        </div>

        <div class="transcript-en">${displayEn}</div>

        ${sentence.ipa && this.showIPA ? `<div class="transcript-ipa">${sentence.ipa}</div>` : ''}

        ${sentence.vi && this.showVietnamese ? `
          <div class="transcript-vi">
            <span class="vi-flag">🇻🇳</span>
            <span>${sentence.vi}</span>
          </div>
        ` : ''}
      `;

      // Click on whole card to seek
      itemEl.addEventListener('click', (e) => {
        if (e.target.closest('.item-actions')) return;
        this.highlightActiveSentence(index);
        this.onSentenceClick(sentence, index, false);
      });

      // Click play button
      const playBtn = itemEl.querySelector('.btn-play-sentence');
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.highlightActiveSentence(index);
        this.onSentenceClick(sentence, index, false);
      });

      // Click loop button
      const loopBtn = itemEl.querySelector('.btn-loop-sentence');
      loopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isLooping = loopBtn.classList.toggle('active');
        this.highlightActiveSentence(index);
        this.onSentenceClick(sentence, index, isLooping);
      });

      // Click Shadowing Practice button
      const practiceBtn = itemEl.querySelector('.btn-shadow-now');
      practiceBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onPracticeSentence(sentence, index);
      });

      this.container.appendChild(itemEl);
    });
  }

  toggleVietnamese(show) {
    this.showVietnamese = show !== undefined ? show : !this.showVietnamese;
    this.render();
  }

  toggleIPA(show) {
    this.showIPA = show !== undefined ? show : !this.showIPA;
    this.render();
  }

  toggleAutoScroll(enabled) {
    this.autoScrollEnabled = enabled !== undefined ? enabled : !this.autoScrollEnabled;
  }

  toggleKeywordMask(enabled) {
    this.keywordMaskMode = enabled !== undefined ? enabled : !this.keywordMaskMode;
    this.render();
  }

  search(query) {
    if (!query) {
      this.container.querySelectorAll('.transcript-item').forEach(el => el.style.display = '');
      return;
    }
    const q = query.toLowerCase();
    this.sentences.forEach((s, idx) => {
      const match = (s.en && s.en.toLowerCase().includes(q)) || (s.vi && s.vi.toLowerCase().includes(q));
      const el = this.container.children[idx];
      if (el) el.style.display = match ? '' : 'none';
    });
  }
}
