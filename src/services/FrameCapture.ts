export interface FrameCaptureFiles {
  prepare: () => Promise<void>;
  isCompletePNG: (path: string) => Promise<boolean>;
  remove: (path: string) => Promise<void>;
  wait: (milliseconds: number) => Promise<void>;
}

let sequence = 0;

/** VLC 的成功事件早于 PNG 写完；等待完整文件后才交给相册，失败清理本次缓存。 */
export class FrameCapture {
  private active = false;
  private disposed = false;
  constructor(
    private readonly directory: string,
    private readonly files: FrameCaptureFiles,
    private readonly now = Date.now,
  ) {}
  activate() {
    this.disposed = false;
  }
  dispose() {
    this.disposed = true;
  }
  get busy() {
    return this.active;
  }
  async capture(request: (path: string) => void): Promise<string> {
    if (this.disposed) throw new Error('直播间已关闭');
    if (this.active) throw new Error('正在保存截图，请稍后');
    this.active = true;
    const path = `${this.directory}/frame-${this.now()}-${++sequence}.png`;
    let retained = false;
    try {
      await this.files.prepare();
      if (this.disposed) throw new Error('直播间已关闭');
      request(path);
      const deadline = this.now() + 8000;
      while (this.now() < deadline) {
        const complete = await this.files.isCompletePNG(path);
        if (complete) {
          if (this.disposed) throw new Error('直播间已关闭');
          retained = true;
          return path;
        }
        // 已请求的原生写入不能取消；离开页面后继续等待，以清理可能迟到的本次文件。
        await this.files.wait(100);
      }
      throw new Error('截图超时，请等待视频开始播放后重试');
    } finally {
      this.active = false;
      if (!retained) await this.remove(path);
    }
  }
  async remove(path: string) {
    if (
      !path.startsWith(this.directory + '/') ||
      !/^frame-\d+-\d+\.png$/.test(path.slice(this.directory.length + 1))
    )
      return;
    try {
      await this.files.remove(path);
    } catch {
      /* 只清理当前截图，不影响其他缓存。 */
    }
  }
}
