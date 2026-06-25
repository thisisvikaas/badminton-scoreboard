"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CalendarDays,
  Download,
  Eye,
  Image as ImageIcon,
  LockKeyhole,
  MessageSquareText,
  Pencil,
  PlusCircle,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { generateWeeklyFixtures } from "@/lib/fixtures";
import { parseImportText, type ImportMatchInput } from "@/lib/import-results";
import type {
  EnrichedMatch,
  LeaderboardResult,
  Period,
  PlayerRanking,
  PlayerRecord,
  TeamRanking,
} from "@/lib/scoreboard";
import { normalizeName, todayIso } from "@/lib/scoreboard";

const PERIODS: Array<{ value: Period; label: string }> = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
  { value: "all", label: "All" },
];

type FormState = {
  playedOn: string;
  teamAPlayer1: string;
  teamAPlayer2: string;
  teamBPlayer1: string;
  teamBPlayer2: string;
  teamAScore: string;
  teamBScore: string;
};

type ShareFormat = "story" | "square";

const emptyForm = (): FormState => ({
  playedOn: todayIso(),
  teamAPlayer1: "",
  teamAPlayer2: "",
  teamBPlayer1: "",
  teamBPlayer2: "",
  teamAScore: "21",
  teamBScore: "18",
});

export function ScoreboardApp() {
  const [view, setView] = useState<"standings" | "fixtures">("standings");
  const [period, setPeriod] = useState<Period>("weekly");
  const [anchorDate, setAnchorDate] = useState(todayIso());
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResult | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [editingMatchId, setEditingMatchId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [adminPin, setAdminPin] = useState("");
  const [importDate, setImportDate] = useState(todayIso());
  const [importText, setImportText] = useState("");
  const [importPreview, setImportPreview] = useState<ImportMatchInput[]>([]);
  const [shareFormat, setShareFormat] = useState<ShareFormat>("story");
  const [sharePreviewUrl, setSharePreviewUrl] = useState<string>("");

  const playerNames = useMemo(() => players.map((player) => player.name), [players]);

  const loadData = useCallback(async (options?: { clearStatus?: boolean }) => {
    setIsLoading(true);
    if (options?.clearStatus !== false) {
      setStatus("");
    }
    try {
      const [leaderboardResponse, playersResponse] = await Promise.all([
        apiFetch<LeaderboardResult>(
          `/api/leaderboards?period=${period}&date=${anchorDate}`
        ),
        apiFetch<{ players: PlayerRecord[] }>("/api/players"),
      ]);
      setLeaderboard(leaderboardResponse);
      setPlayers(playersResponse.players);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to load scores.");
    } finally {
      setIsLoading(false);
    }
  }, [anchorDate, period]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (sharePreviewUrl) {
        URL.revokeObjectURL(sharePreviewUrl);
      }
    };
  }, [sharePreviewUrl]);

  async function submitMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setStatus("");

    try {
      if (!adminPin.trim()) {
        throw new Error("Enter admin PIN.");
      }

      const names = [
        form.teamAPlayer1,
        form.teamAPlayer2,
        form.teamBPlayer1,
        form.teamBPlayer2,
      ].map((name) => name.trim().replace(/\s+/g, " "));
      const normalizedNames = names.map(normalizeName);

      if (new Set(normalizedNames).size !== 4) {
        throw new Error("Choose four distinct players.");
      }

      const savedPlayers = await Promise.all(
        names.map((name) =>
          apiFetch<{ player: PlayerRecord }>("/api/players", {
            method: "POST",
            body: JSON.stringify({ name, adminPin: adminPin.trim() }),
          })
        )
      );
      const playerIds = savedPlayers.map(({ player }) => player.id);
      const body = JSON.stringify({
        adminPin: adminPin.trim(),
        playedOn: form.playedOn,
        teamAPlayerIds: [playerIds[0], playerIds[1]],
        teamBPlayerIds: [playerIds[2], playerIds[3]],
        teamAScore: Number(form.teamAScore),
        teamBScore: Number(form.teamBScore),
      });

      if (editingMatchId) {
        await apiFetch(`/api/matches/${editingMatchId}`, {
          method: "PATCH",
          body,
        });
        setStatus("Match updated.");
      } else {
        await apiFetch("/api/matches", {
          method: "POST",
          body,
        });
        setStatus("Match saved.");
      }

      setEditingMatchId(null);
      setForm((current) => ({
        ...emptyForm(),
        playedOn: current.playedOn,
      }));
      await loadData({ clearStatus: false });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to save match.");
    } finally {
      setIsSaving(false);
    }
  }

  function editMatch(match: EnrichedMatch) {
    setEditingMatchId(match.id);
    setForm({
      playedOn: match.playedOn,
      teamAPlayer1: match.teamAPlayers[0].name,
      teamAPlayer2: match.teamAPlayers[1].name,
      teamBPlayer1: match.teamBPlayers[0].name,
      teamBPlayer2: match.teamBPlayers[1].name,
      teamAScore: String(match.teamAScore),
      teamBScore: String(match.teamBScore),
    });
    setStatus("Editing selected match.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteMatch(matchId: number) {
    if (!adminPin.trim()) {
      setStatus("Enter admin PIN.");
      return;
    }

    if (!window.confirm("Delete this match?")) {
      return;
    }

    setStatus("");
    try {
      await apiFetch(`/api/matches/${matchId}`, {
        method: "DELETE",
        body: JSON.stringify({ adminPin: adminPin.trim() }),
      });
      setStatus("Match deleted.");
      if (editingMatchId === matchId) {
        cancelEdit();
      }
      await loadData({ clearStatus: false });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to delete match.");
    }
  }

  function cancelEdit() {
    setEditingMatchId(null);
    setForm(emptyForm());
    setStatus("");
  }

  function updateImportText(value: string) {
    setImportText(value);
    setImportPreview([]);
  }

  function previewImport() {
    try {
      const parsed = parseImportText(importText, importDate);
      setImportPreview(parsed);
      setStatus(`Preview ready: ${parsed.length} match${parsed.length === 1 ? "" : "es"}.`);
    } catch (error) {
      setImportPreview([]);
      setStatus(error instanceof Error ? error.message : "Unable to parse scores.");
    }
  }

  async function submitImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setStatus("");

    try {
      if (!adminPin.trim()) {
        throw new Error("Enter admin PIN.");
      }

      const parsed = importPreview.length ? importPreview : parseImportText(importText, importDate);
      await apiFetch<{ imported: unknown[] }>("/api/import-results", {
        method: "POST",
        body: JSON.stringify({
          adminPin: adminPin.trim(),
          playedOn: importDate,
          matches: parsed,
        }),
      });

      setStatus(`Imported ${parsed.length} match${parsed.length === 1 ? "" : "es"}.`);
      setImportText("");
      setImportPreview([]);
      setForm((current) => ({ ...current, playedOn: importDate }));
      setAnchorDate(importDate);
      await loadData({ clearStatus: false });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to import scores.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleShare() {
    if (!leaderboard) {
      return;
    }

    setStatus("");
    try {
      const blob = await renderShareCard(leaderboard, shareFormat);
      const file = new File(
        [blob],
        `badminton-${leaderboard.period.period}-${shareFormat}.png`,
        { type: "image/png" }
      );
      const previewUrl = URL.createObjectURL(blob);
      if (sharePreviewUrl) {
        URL.revokeObjectURL(sharePreviewUrl);
      }
      setSharePreviewUrl(previewUrl);

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Badminton Scoreboard",
          text: `${leaderboard.period.label} badminton standings`,
        });
      } else {
        downloadBlob(blob, file.name);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to create image.");
    }
  }

  const topPlayers = leaderboard?.playerRankings.slice(0, 5) ?? [];
  const topTeams = leaderboard?.teamRankings.slice(0, 5) ?? [];

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f1e8] text-[#10231d]">
      <div className="court-lines" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-[#10231d]/15 pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#10231d] shadow-sm">
              <img className="h-10 w-10" src="/shuttle.svg" alt="" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#d9480f]">Doubles tracker</p>
              <h1 className="text-3xl font-black sm:text-4xl">
                Badminton Scoreboard
              </h1>
              <p className="mt-1 text-sm text-[#48635b]">
                {leaderboard?.period.label ?? "Loading standings"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-lg border border-[#10231d]/20 bg-white/80 px-3 py-2 text-sm font-semibold shadow-sm">
              <CalendarDays size={18} aria-hidden="true" />
              <input
                className="w-36 bg-transparent text-sm outline-none"
                type="date"
                value={anchorDate}
                onChange={(event) => setAnchorDate(event.target.value)}
              />
            </label>
            <button
              className="icon-button"
              type="button"
              onClick={() => void loadData()}
              title="Refresh scores"
              aria-label="Refresh scores"
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <nav className="period-tabs" aria-label="View">
          <button
            className={view === "standings" ? "period-tab active" : "period-tab"}
            type="button"
            onClick={() => setView("standings")}
          >
            Standings
          </button>
          <button
            className={view === "fixtures" ? "period-tab active" : "period-tab"}
            type="button"
            onClick={() => setView("fixtures")}
          >
            Fixtures
          </button>
        </nav>

        {view === "fixtures" ? (
          <FixturesView />
        ) : (
        <>
        <section className="grid gap-4 lg:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.5fr)]">
          <div className="flex flex-col gap-4">
            <QuickImportPanel
              adminPin={adminPin}
              importDate={importDate}
              importText={importText}
              preview={importPreview}
              isSaving={isSaving}
              onAdminPin={setAdminPin}
              onDate={setImportDate}
              onText={updateImportText}
              onPreview={previewImport}
              onSubmit={(event) => void submitImport(event)}
            />

            <form className="tool-panel" onSubmit={(event) => void submitMatch(event)}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="panel-title">
                    {editingMatchId ? "Edit match" : "Add match"}
                  </h2>
                  <p className="panel-subtitle">{form.playedOn}</p>
                </div>
                {editingMatchId ? (
                  <button
                    className="icon-button"
                    type="button"
                    onClick={cancelEdit}
                    title="Cancel edit"
                    aria-label="Cancel edit"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <label className="field-label">
                Admin PIN
                <input
                  className="field-input"
                  type="password"
                  value={adminPin}
                  onChange={(event) => setAdminPin(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>

              <label className="field-label">
                Date
                <input
                  className="field-input"
                  type="date"
                  value={form.playedOn}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, playedOn: event.target.value }))
                  }
                  required
                />
              </label>

              <div className="score-grid">
                <TeamInputs
                  label="Team A"
                  tone="green"
                  playerOne={form.teamAPlayer1}
                  playerTwo={form.teamAPlayer2}
                  score={form.teamAScore}
                  onPlayerOne={(value) =>
                    setForm((current) => ({ ...current, teamAPlayer1: value }))
                  }
                  onPlayerTwo={(value) =>
                    setForm((current) => ({ ...current, teamAPlayer2: value }))
                  }
                  onScore={(value) =>
                    setForm((current) => ({ ...current, teamAScore: value }))
                  }
                />
                <TeamInputs
                  label="Team B"
                  tone="orange"
                  playerOne={form.teamBPlayer1}
                  playerTwo={form.teamBPlayer2}
                  score={form.teamBScore}
                  onPlayerOne={(value) =>
                    setForm((current) => ({ ...current, teamBPlayer1: value }))
                  }
                  onPlayerTwo={(value) =>
                    setForm((current) => ({ ...current, teamBPlayer2: value }))
                  }
                  onScore={(value) =>
                    setForm((current) => ({ ...current, teamBScore: value }))
                  }
                />
              </div>
              <datalist id="player-names">
                {playerNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>

              <button className="primary-button" type="submit" disabled={isSaving}>
                {editingMatchId ? <Pencil size={18} /> : <PlusCircle size={18} />}
                {isSaving ? "Saving" : editingMatchId ? "Update match" : "Save match"}
              </button>
            </form>

            {status ? <p className="status-line">{status}</p> : null}
          </div>

          <div className="flex flex-col gap-4">
            <PeriodTabs period={period} onChange={setPeriod} />
            <SummaryStrip leaderboard={leaderboard} isLoading={isLoading} />
            <div className="grid gap-4 xl:grid-cols-2">
              <RankingPanel
                title="Player Championship"
                icon={<Trophy size={19} aria-hidden="true" />}
                emptyLabel="No player standings yet."
                rows={topPlayers}
                renderRow={(row) => <PlayerRow key={row.playerId} row={row} />}
              />
              <RankingPanel
                title="Team Championship"
                icon={<Users size={19} aria-hidden="true" />}
                emptyLabel="No team standings yet."
                rows={topTeams}
                renderRow={(row) => <TeamRow key={row.pairKey} row={row} />}
              />
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
          <RecentMatches
            matches={leaderboard?.recentMatches ?? []}
            onEdit={editMatch}
            onDelete={(matchId) => void deleteMatch(matchId)}
          />
          <SharePanel
            leaderboard={leaderboard}
            format={shareFormat}
            previewUrl={sharePreviewUrl}
            onFormat={setShareFormat}
            onShare={() => void handleShare()}
          />
        </section>
        </>
        )}
      </div>
    </main>
  );
}

function FixturesView() {
  const [week, setWeek] = useState<ReturnType<typeof generateWeeklyFixtures>>([]);
  const [weeklyBoard, setWeeklyBoard] = useState<LeaderboardResult | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { players } = await apiFetch<{ players: PlayerRecord[] }>("/api/players");
        const names = players.map((player) => player.name);
        const roster =
          names.length >= 4 ? names : ["Vikas", "Darsh", "Lalit", "Ritik", "Kavish"];
        if (active) {
          setWeek(generateWeeklyFixtures(roster));
        }
      } catch {
        if (active) {
          setWeek(generateWeeklyFixtures(["Vikas", "Darsh", "Lalit", "Ritik", "Kavish"]));
        }
      }
    })();
    void (async () => {
      try {
        const board = await apiFetch<LeaderboardResult>(
          `/api/leaderboards?period=weekly&date=${todayIso()}`
        );
        if (active) {
          setWeeklyBoard(board);
        }
      } catch {
        if (active) {
          setWeeklyBoard(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const weeklyPlayers = weeklyBoard?.playerRankings ?? [];
  const winner = weeklyPlayers[0] ?? null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.9fr)]">
      <section className="tool-panel">
        <div className="panel-heading">
          <span className="panel-icon">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <div>
            <h2 className="panel-title">Weekly fixtures</h2>
            <p className="panel-subtitle">6 days · 5 matches a day · everyone partners everyone each day</p>
          </div>
        </div>
        <div className="flex flex-col gap-5">
          {week.map((day) => (
            <div key={day.day}>
              <h3 className="panel-title" style={{ marginBottom: 6 }}>
                Day {day.day}
              </h3>
              <div className="match-list">
                {day.games.map((game, index) => (
                  <article key={index} className="match-row">
                    <div className="match-date">Game {index + 1}</div>
                    <div className="min-w-0 flex-1">
                      <strong>
                        {game.teamA[0]} &amp; {game.teamA[1]}  vs  {game.teamB[0]} &amp; {game.teamB[1]}
                      </strong>
                      {game.resting.length ? (
                        <p className="panel-subtitle">Rests: {game.resting.join(", ")}</p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-4">
        <section className="ranking-panel">
          <div className="panel-heading">
            <span className="panel-icon">
              <Trophy size={19} aria-hidden="true" />
            </span>
            <h2 className="panel-title">This week&apos;s winner</h2>
          </div>
          <div className="ranking-list">
            {winner ? (
              <PlayerRow row={winner} />
            ) : (
              <p className="empty-state">No matches this week yet.</p>
            )}
          </div>
        </section>
        <RankingPanel
          title="Weekly Standings"
          icon={<Trophy size={19} aria-hidden="true" />}
          emptyLabel="No matches this week yet."
          rows={weeklyPlayers}
          renderRow={(row) => <PlayerRow key={row.playerId} row={row} />}
        />
      </div>
    </div>
  );
}

function QuickImportPanel({
  adminPin,
  importDate,
  importText,
  preview,
  isSaving,
  onAdminPin,
  onDate,
  onText,
  onPreview,
  onSubmit,
}: {
  adminPin: string;
  importDate: string;
  importText: string;
  preview: ImportMatchInput[];
  isSaving: boolean;
  onAdminPin: (value: string) => void;
  onDate: (value: string) => void;
  onText: (value: string) => void;
  onPreview: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="tool-panel" onSubmit={onSubmit}>
      <div className="panel-heading">
        <span className="panel-icon">
          <MessageSquareText size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 className="panel-title">Update Scores</h2>
          <p className="panel-subtitle">{preview.length ? `${preview.length} ready` : importDate}</p>
        </div>
      </div>

      <div className="quick-fields">
        <label className="field-label">
          Date
          <input
            className="field-input"
            type="date"
            value={importDate}
            onChange={(event) => onDate(event.target.value)}
            required
          />
        </label>
        <label className="field-label">
          Admin PIN
          <span className="pin-input-wrap">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              className="pin-input"
              type="password"
              value={adminPin}
              onChange={(event) => onAdminPin(event.target.value)}
              autoComplete="current-password"
              required
            />
          </span>
        </label>
      </div>

      <label className="field-label">
        Scores
        <textarea
          className="score-textarea"
          value={importText}
          onChange={(event) => onText(event.target.value)}
          placeholder="Darsh and Hrithik vs Vikas and Lalit. Vikas and Lalit won 3 games 21-17. Darsh and Hrithik won 2 games 21-17."
          rows={5}
          required
        />
      </label>

      {preview.length ? <ImportPreview matches={preview} /> : null}

      <div className="button-row">
        <button
          className="secondary-button"
          type="button"
          onClick={onPreview}
          disabled={!importText.trim() || isSaving}
        >
          <Eye size={18} aria-hidden="true" />
          Preview
        </button>
        <button
          className="primary-button"
          type="submit"
          disabled={!importText.trim() || isSaving}
        >
          <Send size={18} aria-hidden="true" />
          {isSaving ? "Saving" : "Import"}
        </button>
      </div>
    </form>
  );
}

function ImportPreview({ matches }: { matches: ImportMatchInput[] }) {
  return (
    <div className="import-preview">
      {matches.slice(0, 6).map((match, index) => {
        const teamAWon = match.winner === "A";
        return (
          <div key={`${match.playedOn}-${index}`} className="preview-row">
            <span>{index + 1}</span>
            <strong>{teamAWon ? match.teamA.join(" + ") : match.teamB.join(" + ")}</strong>
            <em>
              {teamAWon ? match.teamAScore : match.teamBScore}-
              {teamAWon ? match.teamBScore : match.teamAScore}
            </em>
          </div>
        );
      })}
      {matches.length > 6 ? <p className="preview-more">+{matches.length - 6} more</p> : null}
    </div>
  );
}

function TeamInputs({
  label,
  tone,
  playerOne,
  playerTwo,
  score,
  onPlayerOne,
  onPlayerTwo,
  onScore,
}: {
  label: string;
  tone: "green" | "orange";
  playerOne: string;
  playerTwo: string;
  score: string;
  onPlayerOne: (value: string) => void;
  onPlayerTwo: (value: string) => void;
  onScore: (value: string) => void;
}) {
  const accent = tone === "green" ? "border-[#00a884]" : "border-[#f97316]";

  return (
    <fieldset className={`team-box ${accent}`}>
      <legend>{label}</legend>
      <input
        className="field-input"
        list="player-names"
        placeholder="Player one"
        value={playerOne}
        onChange={(event) => onPlayerOne(event.target.value)}
        required
      />
      <input
        className="field-input"
        list="player-names"
        placeholder="Player two"
        value={playerTwo}
        onChange={(event) => onPlayerTwo(event.target.value)}
        required
      />
      <label className="field-label">
        Score
        <input
          className="score-input"
          type="number"
          min="0"
          inputMode="numeric"
          value={score}
          onChange={(event) => onScore(event.target.value)}
          required
        />
      </label>
    </fieldset>
  );
}

function PeriodTabs({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period) => void;
}) {
  return (
    <nav className="period-tabs" aria-label="Score period">
      {PERIODS.map((item) => (
        <button
          key={item.value}
          className={item.value === period ? "period-tab active" : "period-tab"}
          type="button"
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

function SummaryStrip({
  leaderboard,
  isLoading,
}: {
  leaderboard: LeaderboardResult | null;
  isLoading: boolean;
}) {
  const stats = [
    { label: "Matches", value: leaderboard?.summary.matches ?? 0 },
    { label: "Players", value: leaderboard?.summary.players ?? 0 },
    { label: "Teams", value: leaderboard?.summary.teams ?? 0 },
    { label: "Points", value: leaderboard?.summary.totalPoints ?? 0 },
  ];

  return (
    <div className="summary-strip">
      {stats.map((stat) => (
        <div key={stat.label}>
          <span>{stat.label}</span>
          <strong>{isLoading ? "-" : stat.value}</strong>
        </div>
      ))}
    </div>
  );
}

function RankingPanel<T>({
  title,
  icon,
  rows,
  emptyLabel,
  renderRow,
}: {
  title: string;
  icon: ReactNode;
  rows: T[];
  emptyLabel: string;
  renderRow: (row: T) => React.ReactNode;
}) {
  return (
    <section className="ranking-panel">
      <div className="panel-heading">
        <span className="panel-icon">{icon}</span>
        <h2 className="panel-title">{title}</h2>
      </div>
      <div className="ranking-list">
        {rows.length ? rows.map(renderRow) : <p className="empty-state">{emptyLabel}</p>}
      </div>
    </section>
  );
}

function PlayerRow({ row }: { row: PlayerRanking }) {
  return (
    <article className="rank-card">
      <RankBadge rank={row.rank} />
      <span className="player-dot" style={{ backgroundColor: row.color }} />
      <div className="min-w-0 flex-1">
        <h3>{row.name}</h3>
        <p>
          {row.bestPartner
            ? `Best with ${row.bestPartner.partnerName}`
            : "No partner wins yet"}
        </p>
      </div>
      <StatsPill wins={row.wins} matches={row.matches} winRate={row.winRate} />
    </article>
  );
}

function TeamRow({ row }: { row: TeamRanking }) {
  return (
    <article className="rank-card">
      <RankBadge rank={row.rank} />
      <div className="pair-dots" aria-hidden="true">
        <span style={{ backgroundColor: row.colors[0] }} />
        <span style={{ backgroundColor: row.colors[1] }} />
      </div>
      <div className="min-w-0 flex-1">
        <h3>{row.names.join(" + ")}</h3>
        <p>{row.differential >= 0 ? "+" : ""}{row.differential} differential</p>
      </div>
      <StatsPill wins={row.wins} matches={row.matches} winRate={row.winRate} />
    </article>
  );
}

function RankBadge({ rank }: { rank: number }) {
  return <strong className="rank-badge">{rank}</strong>;
}

function StatsPill({
  wins,
  matches,
  winRate,
}: {
  wins: number;
  matches: number;
  winRate: number;
}) {
  return (
    <div className="stats-pill">
      <strong>{wins}W</strong>
      <span>{matches}M</span>
      <span>{Math.round(winRate * 100)}%</span>
    </div>
  );
}

function RecentMatches({
  matches,
  onEdit,
  onDelete,
}: {
  matches: EnrichedMatch[];
  onEdit: (match: EnrichedMatch) => void;
  onDelete: (matchId: number) => void;
}) {
  return (
    <section className="wide-panel">
      <div className="panel-heading">
        <span className="panel-icon">
          <CalendarDays size={19} aria-hidden="true" />
        </span>
        <h2 className="panel-title">Recent Matches</h2>
      </div>
      <div className="match-list">
        {matches.length ? (
          matches.map((match) => <MatchRow key={match.id} match={match} onEdit={onEdit} onDelete={onDelete} />)
        ) : (
          <p className="empty-state">No matches for this period.</p>
        )}
      </div>
    </section>
  );
}

function MatchRow({
  match,
  onEdit,
  onDelete,
}: {
  match: EnrichedMatch;
  onEdit: (match: EnrichedMatch) => void;
  onDelete: (matchId: number) => void;
}) {
  const teamAWon = match.winnerSide === "A";

  return (
    <article className="match-row">
      <div className="match-date">{formatShortDate(match.playedOn)}</div>
      <div className={teamAWon ? "match-team winner" : "match-team"}>
        <strong>{match.teamAPlayers.map((player) => player.name).join(" + ")}</strong>
        <span>{match.teamAScore}</span>
      </div>
      <div className={teamAWon ? "match-team" : "match-team winner"}>
        <strong>{match.teamBPlayers.map((player) => player.name).join(" + ")}</strong>
        <span>{match.teamBScore}</span>
      </div>
      <div className="match-actions">
        <button
          className="icon-button small"
          type="button"
          onClick={() => onEdit(match)}
          title="Edit match"
          aria-label="Edit match"
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
        <button
          className="icon-button small danger"
          type="button"
          onClick={() => onDelete(match.id)}
          title="Delete match"
          aria-label="Delete match"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function SharePanel({
  leaderboard,
  format,
  previewUrl,
  onFormat,
  onShare,
}: {
  leaderboard: LeaderboardResult | null;
  format: ShareFormat;
  previewUrl: string;
  onFormat: (format: ShareFormat) => void;
  onShare: () => void;
}) {
  const canUseNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <section className="tool-panel">
      <div className="panel-heading">
        <span className="panel-icon">
          <ImageIcon size={19} aria-hidden="true" />
        </span>
        <h2 className="panel-title">Share Card</h2>
      </div>
      <div className="segmented-control">
        <button
          className={format === "story" ? "active" : ""}
          type="button"
          onClick={() => onFormat("story")}
        >
          Story
        </button>
        <button
          className={format === "square" ? "active" : ""}
          type="button"
          onClick={() => onFormat("square")}
        >
          Square
        </button>
      </div>
      {previewUrl ? (
        <img className="share-preview" src={previewUrl} alt="Generated scoreboard share card" />
      ) : (
        <div className="share-placeholder">
          <Share2 size={26} aria-hidden="true" />
        </div>
      )}
      <button
        className="secondary-button"
        type="button"
        onClick={onShare}
        disabled={!leaderboard}
      >
        {canUseNativeShare ? (
          <Share2 size={18} />
        ) : (
          <Download size={18} />
        )}
        Create image
      </button>
    </section>
  );
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload as T;
}

async function renderShareCard(leaderboard: LeaderboardResult, format: ShareFormat) {
  const size =
    format === "story"
      ? { width: 1080, height: 1920 }
      : { width: 1080, height: 1080 };
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas is unavailable.");
  }

  drawShareCard(context, leaderboard, size.width, size.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Unable to export image.");
  }
  return blob;
}

function drawShareCard(
  context: CanvasRenderingContext2D,
  leaderboard: LeaderboardResult,
  width: number,
  height: number
) {
  const story = height > width;
  context.fillStyle = "#f5f1e8";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#00a884";
  context.fillRect(0, 0, width, story ? 350 : 260);
  context.fillStyle = "#10231d";
  context.fillRect(0, story ? 310 : 230, width, 18);
  context.fillStyle = "#f97316";
  context.fillRect(0, story ? 328 : 248, width, 18);

  context.fillStyle = "#ffffff";
  context.font = "900 72px Arial";
  context.fillText("Badminton Scoreboard", 70, 130);
  context.font = "700 42px Arial";
  context.fillText(leaderboard.period.label, 72, 205);

  context.fillStyle = "#10231d";
  context.font = "900 48px Arial";
  context.fillText("Player Championship", 72, story ? 455 : 365);
  drawShareRows(
    context,
    leaderboard.playerRankings.slice(0, 5).map((row) => ({
      rank: row.rank,
      name: row.name,
      detail: `${row.wins} wins | ${Math.round(row.winRate * 100)}%`,
      color: row.color,
    })),
    story ? 505 : 410
  );

  const teamStart = story ? 960 : 695;
  context.font = "900 48px Arial";
  context.fillText("Team Championship", 72, teamStart);
  drawShareRows(
    context,
    leaderboard.teamRankings.slice(0, 5).map((row) => ({
      rank: row.rank,
      name: row.names.join(" + "),
      detail: `${row.wins} wins | ${row.differential >= 0 ? "+" : ""}${row.differential}`,
      color: row.colors[0],
    })),
    teamStart + 50
  );

  const footerY = height - 115;
  context.fillStyle = "#10231d";
  context.font = "700 34px Arial";
  context.fillText(`${leaderboard.summary.matches} matches`, 72, footerY);
  context.fillText(`${leaderboard.summary.totalPoints} points`, 350, footerY);
  context.fillStyle = "#48635b";
  context.font = "500 28px Arial";
  context.fillText("Created from Badminton Scoreboard", 72, footerY + 52);
}

function drawShareRows(
  context: CanvasRenderingContext2D,
  rows: Array<{ rank: number; name: string; detail: string; color: string }>,
  startY: number
) {
  const rowHeight = 84;
  if (!rows.length) {
    context.fillStyle = "#48635b";
    context.font = "600 34px Arial";
    context.fillText("No matches yet", 72, startY + 42);
    return;
  }

  rows.forEach((row, index) => {
    const y = startY + index * rowHeight;
    context.fillStyle = "#ffffff";
    roundRect(context, 70, y, 940, 64, 18);
    context.fill();
    context.fillStyle = row.color;
    context.beginPath();
    context.arc(108, y + 32, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#10231d";
    context.font = "900 32px Arial";
    context.fillText(String(row.rank), 142, y + 43);
    context.font = "800 32px Arial";
    context.fillText(trimText(context, row.name, 560), 198, y + 43);
    context.fillStyle = "#48635b";
    context.font = "700 27px Arial";
    context.fillText(row.detail, 760, y + 42);
  });
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
}

function trimText(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number
) {
  if (context.measureText(value).width <= maxWidth) {
    return value;
  }

  let next = value;
  while (next.length > 3 && context.measureText(`${next}...`).width > maxWidth) {
    next = next.slice(0, -1);
  }
  return `${next}...`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function formatShortDate(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleString("en", {
    day: "numeric",
    month: "short",
  });
}
