/**
 * YouTube IFrame Player Manager
 */
export class YouTubePlayerManager {
  constructor({ containerId, onTimeUpdate, onStateChange, onReady }) {
    this.containerId = containerId;
    this.onTimeUpdate = onTimeUpdate || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.onReady = onReady || (() => {});

    this.player = null;
    this.isReady = false;
    this.timeUpdateTimer = null;
    this.currentSegment = null; // { start, end, loop, onEnd }
    this.autoPauseAtSegmentEnd = false;

    this.initApi();
  }

  initApi() {
    if (window.YT && window.YT.Player) {
      this.isApiLoaded = true;
      return;
    }

    if (!window.onYouTubeIframeAPIReadyQueue) {
      window.onYouTubeIframeAPIReadyQueue = [];
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
        window.onYouTubeIframeAPIReadyQueue.forEach(cb => cb());
        window.onYouTubeIframeAPIReadyQueue = [];
      };
    }
  }

  loadVideo(videoId, startSeconds = 0) {
    if (!this.player) {
      const initPlayer = () => {
        this.player = new window.YT.Player(this.containerId, {
          height: '100%',
          width: '100%',
          videoId: videoId,
          playerVars: {
            playsinline: 1,
            start: Math.floor(startSeconds),
            rel: 0,
            modestbranding: 1,
            controls: 1
          },
          events: {
            onReady: (event) => {
              this.isReady = true;
              this.startTimeTracking();
              this.onReady(event);
            },
            onStateChange: (event) => {
              this.handleStateChange(event);
            }
          }
        });
      };

      if (window.YT && window.YT.Player) {
        initPlayer();
      } else {
        window.onYouTubeIframeAPIReadyQueue.push(initPlayer);
      }
    } else {
      if (this.isReady && this.player.loadVideoById) {
        this.player.loadVideoById({
          videoId: videoId,
          startSeconds: startSeconds
        });
      }
    }
  }

  startTimeTracking() {
    if (this.timeUpdateTimer) clearInterval(this.timeUpdateTimer);
    this.timeUpdateTimer = setInterval(() => {
      if (this.isReady && this.player && typeof this.player.getCurrentTime === 'function') {
        const currentTime = this.player.getCurrentTime();
        this.onTimeUpdate(currentTime);

        // Check if we are currently playing a specific segment/sentence
        if (this.currentSegment) {
          // Only evaluate end condition after the player has actually seeked close to start
          if (currentTime >= this.currentSegment.start - 0.5) {
            // Compensate for iframe postMessage & audio buffer latency (~80ms)
            if (currentTime >= this.currentSegment.end - 0.08) {
              if (this.currentSegment.loop) {
                this.seekTo(this.currentSegment.start);
                this.play();
              } else {
                if (this.autoPauseAtSegmentEnd || this.currentSegment.pauseAtEnd) {
                  this.pause();
                }
                if (typeof this.currentSegment.onEnd === 'function') {
                  this.currentSegment.onEnd();
                }
                this.currentSegment = null;
              }
            }
          }
        }
      }
    }, 35); // 35ms (~30fps) for instantaneous smooth highlight and seek tracking
  }

  handleStateChange(event) {
    // YT.PlayerState: -1 (unstarted), 0 (ended), 1 (playing), 2 (paused), 3 (buffering), 5 (video cued)
    this.onStateChange(event.data);
    if (event.data === 1 || event.data === 2) {
      if (this.isReady && this.player && typeof this.player.getCurrentTime === 'function') {
        this.onTimeUpdate(this.player.getCurrentTime());
      }
    }
  }

  play() {
    if (this.isReady && this.player && this.player.playVideo) {
      this.player.playVideo();
    }
  }

  pause() {
    if (this.isReady && this.player && this.player.pauseVideo) {
      this.player.pauseVideo();
    }
  }

  seekTo(seconds) {
    if (this.isReady && this.player && this.player.seekTo) {
      this.player.seekTo(seconds, true);
      this.onTimeUpdate(seconds);
    }
  }

  setPlaybackRate(rate) {
    if (this.isReady && this.player && this.player.setPlaybackRate) {
      this.player.setPlaybackRate(rate);
    }
  }

  playSegment(start, end, loop = false, onEnd = null, pauseAtEnd = false) {
    this.currentSegment = { start, end, loop, onEnd, pauseAtEnd };
    this.seekTo(start);
    this.play();
  }

  clearSegment() {
    this.currentSegment = null;
  }

  setAutoPauseAtSegmentEnd(enabled) {
    this.autoPauseAtSegmentEnd = enabled;
  }

  destroy() {
    if (this.timeUpdateTimer) clearInterval(this.timeUpdateTimer);
    if (this.player && this.player.destroy) {
      this.player.destroy();
      this.player = null;
      this.isReady = false;
    }
  }
}
