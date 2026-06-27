"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Prediction = {
  id: string;
  fullName: string;
  whatsapp: string;
  ticketNumber: string;
  purchaseAmount: number;
  matchId: string;
  scoreA: number;
  scoreB: number;
  acceptedTerms: boolean;
  createdAt: string;
  winner: "pending" | "team-a" | "team-b" | "draw";
};

type Match = {
  id: string;
  label: string;
  teamA: string;
  teamB: string;
};

type Message = {
  type: "success" | "error";
  text: string;
};

const matches: Match[] = [
  { id: "arg-vs-fra", label: "Argentina vs France", teamA: "Argentina", teamB: "France" },
  { id: "bra-vs-ger", label: "Brazil vs Germany", teamA: "Brazil", teamB: "Germany" },
  { id: "esp-vs-eng", label: "Spain vs England", teamA: "Spain", teamB: "England" },
  { id: "ita-vs-por", label: "Italy vs Portugal", teamA: "Italy", teamB: "Portugal" },
];

const STORAGE_KEY = "venice-world-cup-predictions";
const ADMIN_PASSWORD = "venice2026";

const defaultForm = {
  fullName: "",
  whatsapp: "",
  ticketNumber: "",
  purchaseAmount: "",
  matchId: matches[0].id,
  scoreA: "",
  scoreB: "",
  acceptedTerms: false,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(value);
}

function getMatchById(matchId: string) {
  return matches.find((match) => match.id === matchId) ?? matches[0];
}

function getWinnerLabel(winner: Prediction["winner"], match: Match) {
  switch (winner) {
    case "team-a":
      return match.teamA;
    case "team-b":
      return match.teamB;
    case "draw":
      return "Draw";
    default:
      return "Pending";
  }
}

export default function Home() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [form, setForm] = useState(defaultForm);
  const [message, setMessage] = useState<Message | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMatch, setFilterMatch] = useState("all");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Prediction[];
        setPredictions(parsed);
      }
    } catch {
      // Ignore malformed local storage values.
    }

    setHasLoaded(true);
  }, []);

  useEffect(() => {
    if (!hasLoaded || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(predictions));
  }, [predictions, hasLoaded]);

  const filteredPredictions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return predictions.filter((prediction) => {
      const match = getMatchById(prediction.matchId);
      const matchesQuery = filterMatch === "all" || prediction.matchId === filterMatch;
      const searchQuery =
        !query ||
        prediction.fullName.toLowerCase().includes(query) ||
        prediction.ticketNumber.toLowerCase().includes(query) ||
        prediction.whatsapp.toLowerCase().includes(query) ||
        match.label.toLowerCase().includes(query);

      return matchesQuery && searchQuery;
    });
  }, [filterMatch, predictions, searchTerm]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    const fullName = form.fullName.trim();
    const whatsapp = form.whatsapp.trim();
    const ticketNumber = form.ticketNumber.trim().toUpperCase();
    const purchaseAmount = Number(form.purchaseAmount);
    const scoreA = Number(form.scoreA);
    const scoreB = Number(form.scoreB);

    if (!fullName || !whatsapp || !ticketNumber || !form.matchId || !form.acceptedTerms) {
      setMessage({ type: "error", text: "Please complete every field and accept the terms to continue." });
      return;
    }

    if (Number.isNaN(purchaseAmount) || purchaseAmount < 1500) {
      setMessage({ type: "error", text: "The purchase amount must be at least MXN $1,500." });
      return;
    }

    if (Number.isNaN(scoreA) || Number.isNaN(scoreB) || scoreA < 0 || scoreB < 0) {
      setMessage({ type: "error", text: "Please enter a valid goal prediction for both teams." });
      return;
    }

    const duplicate = predictions.some((prediction) => prediction.ticketNumber.toUpperCase() === ticketNumber);
    if (duplicate) {
      setMessage({ type: "error", text: "This ticket number has already been used for a prediction." });
      return;
    }

    const nextPrediction: Prediction = {
      id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`,
      fullName,
      whatsapp,
      ticketNumber,
      purchaseAmount,
      matchId: form.matchId,
      scoreA,
      scoreB,
      acceptedTerms: true,
      createdAt: new Date().toISOString(),
      winner: "pending",
    };

    setPredictions((current) => [nextPrediction, ...current]);
    setForm({ ...defaultForm, matchId: form.matchId });
    setMessage({
      type: "success",
      text: `Your prediction for ${getMatchById(form.matchId).label} was received successfully.`,
    });
  };

  const handleAdminLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (adminPassword === ADMIN_PASSWORD) {
      setIsAdminAuthenticated(true);
      setAdminPassword("");
      setIsAdminOpen(true);
      return;
    }

    setMessage({ type: "error", text: "The admin password is incorrect." });
  };

  const updateWinner = (id: string, winner: Prediction["winner"]) => {
    setPredictions((current) => current.map((prediction) => (prediction.id === id ? { ...prediction, winner } : prediction)));
  };

  const deletePrediction = (id: string) => {
    setPredictions((current) => current.filter((prediction) => prediction.id !== id));
  };

  const exportToCsv = () => {
    const headers = ["Customer", "WhatsApp", "Ticket", "Amount", "Match", "Prediction", "Winner", "Created"];
    const rows = predictions.map((prediction) => {
      const match = getMatchById(prediction.matchId);
      return [
        prediction.fullName,
        prediction.whatsapp,
        prediction.ticketNumber,
        prediction.purchaseAmount,
        match.label,
        `${prediction.scoreA} - ${prediction.scoreB}`,
        getWinnerLabel(prediction.winner, match),
        new Date(prediction.createdAt).toLocaleString("en-US"),
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const encoded = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const href = URL.createObjectURL(encoded);
    const link = document.createElement("a");
    link.href = href;
    link.download = "venice-predictions.csv";
    link.click();
    URL.revokeObjectURL(href);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(212,175,55,0.2),_transparent_35%),linear-gradient(135deg,_#050505_0%,_#121212_55%,_#050505_100%)] text-zinc-100">
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-8">
        <header className="rounded-[2rem] border border-white/10 bg-black/70 px-4 py-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-[#d4af37]/60 bg-[#d4af37]/10 p-1">
                <Image src="/venice-store-logo.svg" alt="Venice Store logo" width={56} height={56} />
              </div>
              <div>
                <p className="text-[0.7rem] uppercase tracking-[0.35em] text-[#d4af37]">Venice Store</p>
                <h1 className="text-xl font-semibold tracking-[0.2em] text-white">World Cup Predictor</h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="rounded-full border border-[#d4af37]/50 px-4 py-2 text-sm font-semibold text-[#f5d97a] transition hover:border-[#d4af37] hover:bg-[#d4af37]/10"
            >
              Admin Panel
            </button>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-in rounded-[2rem] border border-white/10 bg-zinc-950/80 p-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur sm:p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-[#d4af37]">Prediction Form</p>
                <h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">Place your winning pick</h2>
              </div>
              <div className="rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-3 py-1 text-sm text-[#f5d97a]">
                Local storage ready
              </div>
            </div>

            {message ? (
              <div
                className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${
                  message.type === "success"
                    ? "border-[#d4af37]/30 bg-[#d4af37]/10 text-[#f5d97a]"
                    : "border-rose-400/20 bg-rose-500/10 text-rose-200"
                }`}
              >
                {message.text}
              </div>
            ) : null}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm text-zinc-300">
                  <span>Customer full name</span>
                  <input
                    required
                    value={form.fullName}
                    onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                    className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                    placeholder="Alex Rivera"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-zinc-300">
                  <span>WhatsApp number</span>
                  <input
                    required
                    value={form.whatsapp}
                    onChange={(event) => setForm((current) => ({ ...current, whatsapp: event.target.value }))}
                    className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                    placeholder="+52 55 1234 5678"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm text-zinc-300">
                  <span>Purchase ticket number</span>
                  <input
                    required
                    value={form.ticketNumber}
                    onChange={(event) => setForm((current) => ({ ...current, ticketNumber: event.target.value }))}
                    className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                    placeholder="TKT-1024"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-zinc-300">
                  <span>Purchase amount (MXN)</span>
                  <input
                    required
                    type="number"
                    min="1500"
                    step="50"
                    value={form.purchaseAmount}
                    onChange={(event) => setForm((current) => ({ ...current, purchaseAmount: event.target.value }))}
                    className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                    placeholder="1500"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-2 text-sm text-zinc-300">
                <span>Select match</span>
                <select
                  value={form.matchId}
                  onChange={(event) => setForm((current) => ({ ...current, matchId: event.target.value }))}
                  className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                >
                  {matches.map((match) => (
                    <option key={match.id} value={match.id}>
                      {match.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-3xl border border-[#d4af37]/20 bg-[#d4af37]/5 p-4">
                <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-[#d4af37]">Score prediction</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-2 text-sm text-zinc-300">
                    <span>{getMatchById(form.matchId).teamA} goals</span>
                    <input
                      required
                      type="number"
                      min="0"
                      value={form.scoreA}
                      onChange={(event) => setForm((current) => ({ ...current, scoreA: event.target.value }))}
                      className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                      placeholder="0"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm text-zinc-300">
                    <span>{getMatchById(form.matchId).teamB} goals</span>
                    <input
                      required
                      type="number"
                      min="0"
                      value={form.scoreB}
                      onChange={(event) => setForm((current) => ({ ...current, scoreB: event.target.value }))}
                      className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-zinc-900/60 px-4 py-3 text-sm text-zinc-300">
                <input
                  required
                  type="checkbox"
                  checked={form.acceptedTerms}
                  onChange={(event) => setForm((current) => ({ ...current, acceptedTerms: event.target.checked }))}
                  className="mt-1 h-4 w-4 rounded border-white/20 bg-zinc-800 text-[#d4af37]"
                />
                <span>I accept the terms and confirm that only one prediction is submitted per ticket number.</span>
              </label>

              <button
                type="submit"
                className="w-full rounded-2xl bg-gradient-to-r from-[#d4af37] to-[#f5d97a] px-4 py-3 font-semibold text-black transition hover:scale-[1.01] hover:shadow-[0_0_30px_rgba(212,175,55,0.25)]"
              >
                Submit prediction
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <div className="animate-fade-in rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.3)] backdrop-blur">
              <p className="text-sm uppercase tracking-[0.3em] text-[#d4af37]">Why choose Venice</p>
              <h3 className="mt-2 text-2xl font-semibold text-white">Elevated experience for every fan</h3>
              <ul className="mt-4 space-y-3 text-sm text-zinc-300">
                <li>• Premium black, white and gold presentation.</li>
                <li>• One prediction per ticket with instant confirmation.</li>
                <li>• Secure local storage for quick admin review.</li>
              </ul>
            </div>

            <div className="animate-fade-in rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.3)] backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-[#d4af37]">Current activity</p>
                  <h3 className="mt-2 text-xl font-semibold text-white">{predictions.length} predictions stored</h3>
                </div>
                <div className="rounded-full border border-[#d4af37]/30 px-3 py-1 text-sm text-[#f5d97a]">
                  {matches.length} matches
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {matches.map((match) => {
                  const count = predictions.filter((prediction) => prediction.matchId === match.id).length;
                  return (
                    <div key={match.id} className="rounded-2xl border border-white/10 bg-black/60 p-3">
                      <p className="text-sm font-semibold text-white">{match.label}</p>
                      <p className="mt-1 text-sm text-zinc-400">{count} predictions</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {isAdminOpen ? (
          <section className="animate-fade-in rounded-[2rem] border border-white/10 bg-zinc-950/80 p-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-[#d4af37]">Admin dashboard</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">Review every prediction</h2>
              </div>
              {!isAdminAuthenticated ? (
                <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleAdminLogin}>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    placeholder="Admin password"
                    className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 text-sm outline-none transition focus:border-[#d4af37]"
                  />
                  <button
                    type="submit"
                    className="rounded-2xl border border-[#d4af37]/40 px-4 py-3 text-sm font-semibold text-[#f5d97a] transition hover:bg-[#d4af37]/10"
                  >
                    Unlock panel
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={exportToCsv}
                    className="rounded-2xl border border-[#d4af37]/40 px-4 py-3 text-sm font-semibold text-[#f5d97a] transition hover:bg-[#d4af37]/10"
                  >
                    Export to Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAdminOpen(false)}
                    className="rounded-2xl border border-white/10 px-4 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-white/10"
                  >
                    Close panel
                  </button>
                </div>
              )}
            </div>

            {isAdminAuthenticated ? (
              <>
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-black/60 p-4">
                    <p className="text-sm text-zinc-400">Total predictions</p>
                    <p className="mt-2 text-2xl font-semibold text-white">{predictions.length}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/60 p-4">
                    <p className="text-sm text-zinc-400">Winners selected</p>
                    <p className="mt-2 text-2xl font-semibold text-white">
                      {predictions.filter((prediction) => prediction.winner !== "pending").length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/60 p-4">
                    <p className="text-sm text-zinc-400">Average ticket amount</p>
                    <p className="mt-2 text-2xl font-semibold text-white">
                      {predictions.length > 0
                        ? formatCurrency(Math.round(predictions.reduce((sum, item) => sum + item.purchaseAmount, 0) / predictions.length))
                        : formatCurrency(0)}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-2 text-sm text-zinc-300">
                    <span>Search customer</span>
                    <input
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                      placeholder="Search by name, ticket, or WhatsApp"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm text-zinc-300">
                    <span>Filter by match</span>
                    <select
                      value={filterMatch}
                      onChange={(event) => setFilterMatch(event.target.value)}
                      className="rounded-2xl border border-white/10 bg-zinc-900/80 px-4 py-3 outline-none transition focus:border-[#d4af37]"
                    >
                      <option value="all">All matches</option>
                      {matches.map((match) => (
                        <option key={match.id} value={match.id}>
                          {match.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
                  <div className="grid grid-cols-[1.2fr_1fr_0.8fr_0.7fr_0.7fr] bg-black/80 px-3 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#d4af37]">
                    <span>Customer</span>
                    <span>Match</span>
                    <span>Prediction</span>
                    <span>Winner</span>
                    <span>Actions</span>
                  </div>
                  <div className="divide-y divide-white/10 bg-zinc-950/80">
                    {filteredPredictions.length === 0 ? (
                      <div className="px-3 py-6 text-center text-sm text-zinc-400">No predictions match the current filters.</div>
                    ) : (
                      filteredPredictions.map((prediction) => {
                        const match = getMatchById(prediction.matchId);
                        return (
                          <div key={prediction.id} className="grid grid-cols-1 gap-3 px-3 py-3 text-sm text-zinc-300 md:grid-cols-[1.2fr_1fr_0.8fr_0.7fr_0.7fr] md:items-center">
                            <div>
                              <p className="font-semibold text-white">{prediction.fullName}</p>
                              <p className="text-xs text-zinc-500">{prediction.whatsapp} • {prediction.ticketNumber}</p>
                            </div>
                            <div>
                              <p>{match.label}</p>
                              <p className="text-xs text-zinc-500">{formatCurrency(prediction.purchaseAmount)}</p>
                            </div>
                            <div>
                              <p>
                                {prediction.scoreA} - {prediction.scoreB}
                              </p>
                              <p className="text-xs text-zinc-500">{prediction.createdAt.slice(0, 10)}</p>
                            </div>
                            <select
                              value={prediction.winner}
                              onChange={(event) => updateWinner(prediction.id, event.target.value as Prediction["winner"])}
                              className="rounded-2xl border border-white/10 bg-zinc-900/80 px-3 py-2 outline-none transition focus:border-[#d4af37]"
                            >
                              <option value="pending">Pending</option>
                              <option value="team-a">{match.teamA}</option>
                              <option value="team-b">{match.teamB}</option>
                              <option value="draw">Draw</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => deletePrediction(prediction.id)}
                              className="rounded-2xl border border-rose-400/30 px-3 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10"
                            >
                              Delete
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}
