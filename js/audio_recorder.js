/**
 * Audio Recorder & Real-time Waveform Visualizer
 */
export class AudioRecorder {
  constructor({ canvasId }) {
    this.canvas = document.getElementById(canvasId);
    this.canvasCtx = this.canvas ? this.canvas.getContext('2d') : null;

    this.mediaRecorder = null;
    this.audioChunks = [];
    this.audioBlob = null;
    this.audioUrl = null;
    this.audioElement = new Audio();

    this.audioCtx = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    this.animationId = null;
    this.isRecording = false;
  }

  async initStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Trình duyệt của bạn không hỗ trợ ghi âm trực tiếp qua Web Audio API.");
    }

    if (!this.stream) {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
    }
    return this.stream;
  }

  async startRecording() {
    await this.initStream();
    this.audioChunks = [];
    this.audioBlob = null;
    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
      this.audioUrl = null;
    }

    // Initialize AudioContext for visualizer
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.source = this.audioCtx.createMediaStreamSource(this.stream);
      this.source.connect(this.analyser);
    }

    // Setup MediaRecorder
    let mimeType = 'audio/webm;codecs=opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
      else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
      else mimeType = '';
    }

    const options = mimeType ? { mimeType } : {};
    this.mediaRecorder = new MediaRecorder(this.stream, options);

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.audioChunks.push(e.data);
      }
    };

    this.mediaRecorder.start(100);
    this.isRecording = true;
    this.drawWaveform();
  }

  stopRecording() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        this.isRecording = false;
        if (this.animationId) cancelAnimationFrame(this.animationId);
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        this.isRecording = false;
        if (this.animationId) cancelAnimationFrame(this.animationId);
        this.clearCanvas();

        this.audioBlob = new Blob(this.audioChunks, { type: this.mediaRecorder.mimeType || 'audio/webm' });
        this.audioUrl = URL.createObjectURL(this.audioBlob);
        this.audioElement.src = this.audioUrl;
        resolve({ blob: this.audioBlob, url: this.audioUrl });
      };

      this.mediaRecorder.stop();
    });
  }

  playRecordedAudio(onEnded = null) {
    if (this.audioUrl) {
      this.audioElement.currentTime = 0;
      if (onEnded) {
        this.audioElement.onended = onEnded;
      }
      this.audioElement.play();
    }
  }

  stopPlayback() {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
    }
  }

  drawWaveform() {
    if (!this.canvasCtx || !this.analyser || !this.isRecording) return;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      if (!this.isRecording) return;
      this.animationId = requestAnimationFrame(draw);

      this.analyser.getByteFrequencyData(dataArray);

      const width = this.canvas.width;
      const height = this.canvas.height;
      this.canvasCtx.clearRect(0, 0, width, height);

      const barWidth = (width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * height * 0.9;

        // Gradient color for bars
        const gradient = this.canvasCtx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, '#6366f1'); // Indigo
        gradient.addColorStop(0.5, '#ec4899'); // Pink
        gradient.addColorStop(1, '#06b6d4'); // Cyan

        this.canvasCtx.fillStyle = gradient;
        this.canvasCtx.beginPath();
        if (this.canvasCtx.roundRect) {
          this.canvasCtx.roundRect(x, height - barHeight, barWidth - 2, barHeight, [4, 4, 0, 0]);
          this.canvasCtx.fill();
        } else {
          this.canvasCtx.fillRect(x, height - barHeight, barWidth - 2, barHeight);
        }

        x += barWidth;
        if (x >= width) break;
      }
    };

    draw();
  }

  clearCanvas() {
    if (this.canvasCtx && this.canvas) {
      this.canvasCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  cleanup() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close();
    }
  }
}
