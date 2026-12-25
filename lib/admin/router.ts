export type Ctx = { req: Request; id: number; url: URL; body: <T>(schema: { parse: (v: unknown) => T }) => Promise<T> };
export type Handler = (c: Ctx) => Promise<unknown>;
/** المفتاح: "METHOD path" و :id للرقم */
export type Routes = Record<string, Handler>;
