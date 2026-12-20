import Link from "next/link";

export default function NotFound() {
  return (
    <div className="message">
      <h1>यो पृष्ठ भेटिएन</h1>
      <p>समाचार हटाइएको वा लिङ्क गलत हुन सक्छ।</p>
      <Link className="button" href="/">ताजा समाचार हेर्नुहोस्</Link>
    </div>
  );
}
