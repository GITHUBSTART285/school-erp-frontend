export type ActionResult<
  TData = undefined,
  TCode extends string = string,
> =
  | ([TData] extends [undefined]
      ? { ok: true; message?: string }
      : { ok: true; data: TData; message?: string })
  | {
      ok: false;
      code?: TCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };