/** The empty picture: there is nothing to show (yet). */
export default function Quiet({ children }) {
  return <p className="m-0 rounded-xl border-2 border-dashed border-line p-4 text-muted">{children}</p>;
}
