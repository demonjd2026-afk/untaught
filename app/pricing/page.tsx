import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "@/components/Calculator";
import { FREE_STUDENTS, PRICE } from "@/lib/pricing";

export const metadata: Metadata = { title: "Pricing" };

export default function Pricing() {
  return (
    <div className="work pricing">
      <h1>Proof a parent can check</h1>
      <p className="lede">A good centre’s report card looks the same as a poor one’s. Untaught gives good centres a way to show the difference.</p>

      <div className="plans">
        <section>
          <h2>Try</h2>
          <p className="price"><b>Free</b></p>
          <p>For one group of up to {FREE_STUDENTS} students.</p>
          <ul><li>Live quizzes on phones</li><li>Verdict and parent reports</li><li>Public plan record</li></ul>
          <Link className="plain" href="/live">Start a class</Link>
        </section>
        <section className="lead">
          <h2>Centre</h2>
          <p className="price"><b>{PRICE.toLocaleString("en")} ₫</b> per student, per month</p>
          <p>For centres with several groups.</p>
          <ul><li>Everything in Try, for every group</li><li>The centre’s own skills and questions</li><li>Reports with the centre’s name</li></ul>
          <p className="quiet">Not on sale yet. Own questions and branding are still to be built.</p>
        </section>
        <section>
          <h2>Chain</h2>
          <p className="price"><b>By agreement</b></p>
          <p>For head offices with several branches.</p>
          <ul><li>Branches compared on the same skills</li><li>Results exported to the centre’s own software</li></ul>
          <p className="quiet">Planned for after the first paying centres.</p>
        </section>
      </div>

      <h2>What would it cost your centre?</h2>
      <Calculator />
      <p className="quiet">These are proposed prices, and nothing can be bought yet. The calculator is arithmetic. It does not predict how many families will stay.</p>
    </div>
  );
}
