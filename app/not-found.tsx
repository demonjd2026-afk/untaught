import Link from "next/link";

export default function NotFound() {
  return (
    <div className="work">
      <h1>This page does not exist</h1>
      <p className="lede">Check the address, or start again from the puzzle.</p>
      <div className="acts"><Link className="main" href="/">Go to the puzzle</Link><Link className="plain" href="/live">Join or start a class</Link></div>
    </div>
  );
}
