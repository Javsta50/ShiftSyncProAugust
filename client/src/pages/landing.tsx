import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Helmet } from "react-helmet-async";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import RotaMatch from "@/components/landing/rota-match";
import TermsOfService from "@/components/legal/terms-of-service";
import PrivacyPolicy from "@/components/legal/privacy-policy";
import { useAuth } from "@/hooks/use-auth";

const steps = [
  {
    title: "Add your shifts",
    description: "Export your shifts from GRS as an Excel file and upload it, or add them by hand.",
  },
  {
    title: "Mark your days",
    description:
      "Choose the shifts you want covered and the days off you'd be willing to work. Switch on “Seeking swaps” so colleagues can find you.",
  },
  {
    title: "Find a match",
    description: "Browse clinicians at one hub or all of them, and see who needs a day you can work.",
  },
  {
    title: "Agree the swap",
    description: "Message each other to settle the details and both press Agree. Then one of you submits the swap on GRS.",
  },
];

const focusOnDark =
  "focus-visible:ring-white focus-visible:ring-offset-primary-950";

export default function Landing() {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const [showTerms, setShowTerms] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  useEffect(() => {
    if (user) navigate("/dashboard", { replace: true });
  }, [user, navigate]);

  // Signed-in users pass through here on refresh, so don't flash the page at them
  if (isLoading || user) {
    return (
      <div className="flex h-screen items-center justify-center" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>ShiftSyncpro - Shift swaps for WMAS clinicians</title>
        <meta
          name="description"
          content="Find a West Midlands Ambulance Service colleague who can cover your shift, and agree the swap in one place."
        />
      </Helmet>

      <div className="bg-primary-950 text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <span className="rounded-full bg-primary-700 p-1.5">
              <ArrowUpDown className="h-5 w-5" aria-hidden="true" />
            </span>
            ShiftSyncpro
          </div>
          <Button asChild variant="ghost" className={`text-white hover:bg-white/10 hover:text-white ${focusOnDark}`}>
            <Link href="/login">Log in</Link>
          </Button>
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-2 lg:px-8 lg:pb-24 lg:pt-16">
          <div>
            <h1 className="text-balance text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Find someone to swap shifts with
            </h1>
            <p className="mt-5 max-w-lg text-pretty text-lg text-primary-100">
              ShiftSyncpro shows West Midlands Ambulance Service clinicians who is free on the day they need covered, and
              gives them one place to agree the swap.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className={`bg-white text-base text-primary-900 hover:bg-primary-100 ${focusOnDark}`}
              >
                <Link href="/signup">Sign up</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className={`border-primary-300 bg-transparent text-base text-white hover:bg-white/10 hover:text-white ${focusOnDark}`}
              >
                <Link href="/login">Log in</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-primary-200">You'll need a @wmas.nhs.uk email address to sign up.</p>
          </div>

          <RotaMatch />
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
        {/* role="list" because Safari drops list semantics from unstyled lists */}
        <ol role="list" className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ title, description }, index) => (
            <li key={title} className="border-t-2 border-primary-700 pt-4">
              <span className="text-2xl font-bold tabular-nums text-primary-700" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="mt-2 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-pretty text-gray-600">{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <h2 className="text-balance text-2xl font-bold tracking-tight">Got a shift you need covered?</h2>
            <p className="mt-2 max-w-xl text-pretty text-gray-600">
              Open to paramedics, technicians and student paramedics. We'll email you a code to confirm your address.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-primary-700 text-base text-white hover:bg-primary-800">
              <Link href="/signup">Sign up</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-gray-500 text-base hover:bg-gray-100 hover:text-gray-900"
            >
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-6 text-sm text-gray-600 sm:px-6 lg:px-8">
          <span>ShiftSyncpro</span>
          <div className="flex gap-6">
            <button type="button" onClick={() => setShowTerms(true)} className="py-1 underline hover:text-gray-900">
              Terms
            </button>
            <button type="button" onClick={() => setShowPrivacy(true)} className="py-1 underline hover:text-gray-900">
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      <TermsOfService open={showTerms} onOpenChange={setShowTerms} />
      <PrivacyPolicy open={showPrivacy} onOpenChange={setShowPrivacy} />
    </>
  );
}
