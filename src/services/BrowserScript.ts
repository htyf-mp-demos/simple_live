export interface BrowserScriptRequest {
  url: string;
  jscode: string;
  timeout?: number;
  wait?: number;
}
export interface BrowserScriptResult {
  error: string | null;
  data: unknown;
}
export interface BrowserScriptJob {
  id: number;
  request: BrowserScriptRequest;
}
interface PendingJob extends BrowserScriptJob {
  resolve: (value: BrowserScriptResult) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** A bounded, miniapp-owned browser queue; no cookies or script results are logged. */
export class BrowserScriptClient {
  private nextId = 1;
  private jobs: PendingJob[] = [];
  private listener?: (job: BrowserScriptJob | undefined) => void;

  execute(request: BrowserScriptRequest): Promise<BrowserScriptResult> {
    if (
      (request.url !== 'about:blank' && !/^https:\/\//i.test(request.url)) ||
      !request.jscode.trim()
    ) {
      return Promise.reject(new Error('网页脚本参数错误'));
    }
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(
        () => this.settle(id, { error: '网页脚本执行超时', data: null }),
        request.timeout ?? 15000,
      );
      this.jobs.push({ id, request, timer, resolve, reject });
      if (this.jobs.length === 1) this.publish();
    });
  }

  attach(listener: (job: BrowserScriptJob | undefined) => void): () => void {
    if (this.listener) throw new Error('网页脚本视图已挂载');
    this.listener = listener;
    this.publish();
    return () => {
      if (this.listener !== listener) return;
      this.listener = undefined;
      for (const job of this.jobs.splice(0)) {
        clearTimeout(job.timer);
        job.reject(new Error('网页脚本已取消'));
      }
    };
  }

  receive(id: number, raw: string): void {
    if (this.jobs[0]?.id !== id) return;
    try {
      const result: unknown = JSON.parse(raw);
      if (!result || typeof result !== 'object') return;
      const value = result as Record<string, unknown>;
      if (value.kind !== 'simple-live-browser-result' || value.id !== id)
        return;
      this.settle(id, {
        error: value.error ? String(value.error) : null,
        data: value.data,
      });
    } catch {
      // Ignore unrelated page messages; the request still has a timeout.
    }
  }

  fail(id: number): void {
    if (this.jobs[0]?.id === id) {
      this.settle(id, { error: '网页加载失败', data: null });
    }
  }

  private settle(id: number, result: BrowserScriptResult): void {
    const index = this.jobs.findIndex(job => job.id === id);
    if (index < 0) return;
    const [job] = this.jobs.splice(index, 1);
    clearTimeout(job.timer);
    job.resolve(result);
    if (index === 0) this.publish();
  }

  private publish(): void {
    const job = this.jobs[0];
    this.listener?.(job ? { id: job.id, request: job.request } : undefined);
  }
}

export const browserScriptClient = new BrowserScriptClient();

/** Internal code only, with the SDK's function(callback) result convention. */
export function browserScriptSource(job: BrowserScriptJob): string {
  return `(function(){
    var finished=false;
    function reply(error,data){
      if(finished)return;finished=true;
      window.ReactNativeWebView.postMessage(JSON.stringify({kind:'simple-live-browser-result',id:${job.id},error:error?String(error):null,data:data}));
    }
    setTimeout(function(){
      try{(${job.request.jscode})(reply);}catch(error){reply(error&&error.message?error.message:String(error));}
    },${Math.max(0, job.request.wait ?? 0)});
  })();true;`;
}
