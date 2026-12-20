/** 宿主桥接的构造器可能丢失静态常量；SignalR 会比较 constructor.OPEN。 */
export function createSignalRWebSocket<
  C extends new (...args: any[]) => object,
>(Delegate: C) {
  return class SignalRWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    constructor(...args: ConstructorParameters<C>) {
      return new Delegate(...args);
    }
  };
}
