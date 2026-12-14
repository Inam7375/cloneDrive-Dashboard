export const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK")}`;
export const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString() : "—");
export const label = (s: string) => s.replace(/_/g, " ");
