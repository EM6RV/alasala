import { run, now, type Tx } from "./db";

export type Kind = "order" | "stock" | "contest" | "delivered" | "login" | "reservation" | "rate";
const SQL = "INSERT INTO asala_notifications(kind,text,link,created_at) VALUES(?,?,?,?)";
export const notify = (kind: Kind, text: string, link: string, t?: Tx) =>
  t ? t.run(SQL, [kind, text, link, now()]) : run(SQL, [kind, text, link, now()]);
export const adminLog = (action: string, detail = "") =>
  run("INSERT INTO asala_admin_log(action,detail,created_at) VALUES(?,?,?)", [action, detail, now()]);
