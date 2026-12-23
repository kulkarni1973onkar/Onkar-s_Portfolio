import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page container narrow">
      <h1>Page not found</h1>
      <p>That page doesn&apos;t exist or has moved.</p>
      <Link className="btn btn-primary" href="/">Go to the home page</Link>
    </div>
  );
}
