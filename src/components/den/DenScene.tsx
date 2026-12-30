"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import CopyEmail from "@/components/contact/CopyEmail";
import ExternalLink, { LINK_STYLES } from "@/components/ui/ExternalLink";
import FactList from "@/components/ui/FactList";
import Marked from "@/components/ui/Marked";
import TagList from "@/components/ui/TagList";
import { CONTACT, PROFILE_LINKS } from "@/data/contact";
import { COLLABORATIONS, EXPERIENCE } from "@/data/experience";
import { CURSUS, LEXIUM, PROJECTS, RECASTER, SOLACE, type Project } from "@/data/projects";
import { CORE_FOUNDATIONS, SKILL_GROUPS } from "@/data/skills";
import { STATIONS, stationById, type StationId } from "@/den/layout";
import { DEMO_TASKS, TASK_COLUMNS, type DenAction, type DenTouchEvent, type EscrowStage } from "@/den/stations";
import type { Shot } from "@/den/world";
import { ABOUT_COPY, NAV_CTA, WHY_COPY } from "@/lib/constants";

type Listener = (event: DenTouchEvent) => void;

/** One picture of the strip: where the camera stands, and the caption that goes with it. */
type Beat = { shot: Shot | null; side?: "left" | "right"; body: ReactNode };

type Props = {
  id: StationId;
  onAct: (action: DenAction) => void;
  onShot: (shot: Shot | null) => void;
  /** Tells the camera how much of the picture the caption covers. */
  onInset: (right: number, bottom: number) => void;
  listen: (listener: Listener) => () => void;
  onClose: () => void;
  onTravel: (id: StationId) => void;
};

type Scene = { act: Props["onAct"]; listen: Props["listen"]; shout: (word: string) => void };
const SceneContext = createContext<Scene | null>(null);
const useScene = () => useContext(SceneContext)!;

/** Hears what is done to the thing itself in the picture. */
function useTouched(listen: Props["listen"], listener: Listener) {
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => listen((event) => latest.current(event)), [listen]);
}

/**
 * A stop, told as a comic strip: the camera cuts from shot to shot, a caption box goes with each,
 * and most of the story is moved on by handling what is in the picture. The words are the site's own.
 */
export default function DenScene({ id, onAct, onShot, onInset, listen, onClose, onTravel }: Props) {
  const beats = BEATS[id];
  const [index, setIndex] = useState(0);
  const [cry, setCry] = useState<{ word: string; key: number } | null>(null);
  const caption = useRef<HTMLDivElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const beat = beats[index];
  const side = beat.side ?? "left";
  const last = index === beats.length - 1;
  const after = STATIONS[(STATIONS.findIndex((s) => s.id === id) + 1) % STATIONS.length];
  const accent = PROJECTS.find((p) => p.slug === id)?.accent ?? "red";

  const shout = useCallback((word: string) => setCry((old) => ({ word, key: (old?.key ?? 0) + 1 })), []);
  const next = useCallback(() => (last ? onTravel(after.id) : setIndex(index + 1)), [last, after, index, onTravel]);

  useEffect(() => forward.current?.focus({ preventScroll: true }), []);
  useEffect(() => onShot(beat.shot), [beat, onShot]);
  useTouched(listen, (event) => {
    // The boards on the records wall are the way through that strip.
    if (event.type === "record") setIndex(event.index + 1);
  });

  useEffect(() => {
    const node = caption.current;
    if (!node) return;
    node.scrollTop = 0;
    // Layout size, so the entrance animation does not count.
    const measure = () => {
      const width = node.offsetWidth;
      if (width > window.innerWidth * 0.7) onInset(0, window.innerHeight - node.offsetTop);
      else onInset(side === "right" ? window.innerWidth - node.offsetLeft : -(node.offsetLeft + width), 0);
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [index, side, onInset]);
  useEffect(() => () => onInset(0, 0), [onInset]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea")) return;
      const key = event.key.toLowerCase();
      if (key === "w" || key === "arrowup") onClose();
      else if (key === "arrowright" || key === "e") next();
      else if (key === "arrowleft") setIndex((i) => Math.max(0, i - 1));
      else if ((key === " " || key === "enter") && !target?.closest("button, a")) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, onClose]);

  return (
    <SceneContext value={{ act: onAct, listen, shout }}>
      <section aria-label={stationById(id).name} data-accent={accent} className="pointer-events-none absolute inset-0">
        <div
          key={index}
          ref={caption}
          aria-live="polite"
          className={`den-caption pointer-events-auto absolute inset-x-3 bottom-[4.75rem] max-h-[46svh] overflow-y-auto overscroll-contain pr-2 pb-2 select-text md:inset-x-auto md:bottom-24 md:max-h-[calc(100svh-12rem)] md:w-[26rem] ${side === "right" ? "md:right-10" : "md:left-10"}`}
        >
          {beat.body}
        </div>

        {cry && (
          <p key={cry.key} aria-hidden onAnimationEnd={() => setCry(null)} className={`den-cry absolute top-[13%] font-display text-7xl leading-none md:text-9xl ${side === "right" ? "left-[14%]" : "right-[14%]"}`}>
            {cry.word}
          </p>
        )}

        <div className="den-strip pointer-events-auto absolute inset-x-0 bottom-0 flex h-16 items-center justify-between gap-3 bg-ink px-3 md:px-10">
          <button type="button" onClick={onClose} className={STRIP_BUTTON}>
            <kbd className="den-key pointer-coarse:hidden">W</kbd>
            Drive off
          </button>
          <ol className="flex gap-1.5 max-sm:hidden">
            {beats.map((_, i) => (
              <li key={i}>
                <button type="button" onClick={() => setIndex(i)} aria-current={i === index ? "step" : undefined} aria-label={`Picture ${i + 1} of ${beats.length}`} className="group grid h-10 w-9 place-items-center">
                  <span className="h-1.5 w-full bg-steel transition-colors duration-150 group-hover:bg-silver group-aria-[current]:bg-accent" />
                </button>
              </li>
            ))}
          </ol>
          <button ref={forward} type="button" onClick={next} className="inline-flex min-h-11 items-center gap-2 bg-accent px-5 font-display text-2xl leading-none tracking-wide text-on-accent transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5">
            {last ? `Drive to ${after.name}` : "Next"}
            <ArrowRight aria-hidden size={20} />
          </button>
        </div>
      </section>
    </SceneContext>
  );
}

const STRIP_BUTTON = "inline-flex min-h-11 items-center gap-2 px-2 text-sm font-bold text-silver transition-colors duration-150 hover:text-bone";
const CHOICE =
  "inline-flex min-h-11 items-center justify-center gap-2 border-2 border-accent bg-ink px-4 text-sm font-bold text-bone transition-colors duration-150 hover:bg-accent hover:text-on-accent disabled:border-steel disabled:text-silver disabled:hover:bg-ink";
/** The same moves as buttons: there for the keyboard and for fingers, out of the way of a mouse. */
const BY_KEYS = "sr-only focus-within:not-sr-only pointer-coarse:not-sr-only";

function Title({ children }: { children: ReactNode }) {
  return <h2 className="den-title relative z-10 -mb-3 ml-3 w-fit bg-accent px-3 pt-1.5 pb-0.5 font-display text-5xl leading-none tracking-wide text-on-accent md:text-6xl">{children}</h2>;
}

/** The narrator's box: ink on paper. */
function Paper({ children }: { children: ReactNode }) {
  return <div className="den-paper space-y-3 border-[3px] border-ink bg-bone p-5 pt-6 text-[1.0625rem] leading-relaxed text-ink">{children}</div>;
}

/** Where something is to be done. */
function Bench({ children }: { children: ReactNode }) {
  return <div className="mt-3 space-y-3 border-2 border-accent bg-ink p-4 text-bone">{children}</div>;
}

function Opening({ project }: { project: Project }) {
  return (
    <>
      <Title>{project.title}</Title>
      <Paper>
        <p className="text-xl leading-snug font-medium">{project.tagline ?? project.category}</p>
        <p className="text-base">
          {project.period}. {project.status}.
        </p>
      </Paper>
    </>
  );
}

const story = (project: Project) => (
  <Paper>
    <p>
      <Marked text={project.description} marks={project.marks} />
    </p>
  </Paper>
);

function Closing({ project }: { project: Project }) {
  return (
    <div className="space-y-5 border-2 border-accent bg-ink p-5 text-bone">
      <h2 className="sr-only">{project.title}, the facts</h2>
      <FactList facts={project.facts} variant="project" />
      <TagList items={project.stack} label={`${project.title} technologies`} />
      <ul className="flex flex-wrap gap-3">
        {project.links.live && (
          <li>
            <ExternalLink href={project.links.live} context={project.title} variant="primary">Live</ExternalLink>
          </li>
        )}
        <li>
          <ExternalLink href={project.links.github} context={project.title}>GitHub</ExternalLink>
        </li>
        {project.hasCaseStudy && (
          <li>
            {/* A new tab, so the Den is still here afterwards. */}
            <a href={`/projects/${project.slug}`} target="_blank" rel="noopener" className={LINK_STYLES.secondary}>
              Case study
              <ArrowUpRight aria-hidden size={14} className="text-interactive" />
              <span className="sr-only"> of {project.title} (opens in a new tab)</span>
            </a>
          </li>
        )}
      </ul>
    </div>
  );
}

/** Seals a line the way the journal does: PBKDF2 for the key, then AES-GCM 256. Nothing leaves the page. */
async function seal(line: string) {
  const text = new TextEncoder();
  const secret = await crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: crypto.getRandomValues(new Uint8Array(16)), iterations: 100_000 },
    secret,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv: crypto.getRandomValues(new Uint8Array(12)) }, key, text.encode(line));
  return btoa(String.fromCharCode(...new Uint8Array(sealed)));
}

function Journal() {
  const { act, shout } = useScene();
  const [line, setLine] = useState("");
  const [sealed, setSealed] = useState("");
  // Leaving with a line half written takes it off the page again.
  useEffect(() => () => act({ type: "draft", text: "" }), [act]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const plain = line.trim();
    if (!plain) return;
    const text = await seal(plain);
    setSealed(text);
    setLine("");
    act({ type: "cipher", plain, sealed: text });
    shout("Sealed!");
  };
  return (
    <>
      <Paper>
        <p>SOLACE encrypts the journal in the browser. Write a line and watch the page.</p>
      </Paper>
      <Bench>
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="den-line" className="sr-only">A line for the journal</label>
          <input
            id="den-line"
            value={line}
            maxLength={48}
            autoComplete="off"
            placeholder="How was today?"
            onChange={(event) => {
              setLine(event.target.value);
              act({ type: "draft", text: event.target.value });
            }}
            className="min-h-11 min-w-0 flex-1 border-2 border-steel bg-charcoal px-3 text-base text-bone placeholder:text-silver focus:border-accent focus:outline-none"
          />
          <button type="submit" disabled={!line.trim()} className={CHOICE}>Seal it</button>
        </form>
        <p className="text-sm leading-relaxed text-silver">
          {sealed ? (
            <>
              All the server would ever see: <code className="font-mono break-all text-bone">{sealed}</code>
            </>
          ) : (
            "Your line is encrypted here, and never sent or saved."
          )}
        </p>
      </Bench>
    </>
  );
}

function Phases() {
  return (
    <>
      <Title>Still building</Title>
      <Paper>
        <ol className="space-y-1 text-base leading-snug">
          {SOLACE.phases.map((phase) => (
            <li key={phase.number} className={`flex items-baseline gap-3 ${phase.done ? "" : "font-bold"}`}>
              <span className="w-4 shrink-0 font-display text-xl leading-6">{phase.number}</span>
              <span>
                {phase.name}
                {phase.done ? <span className="sr-only"> (done)</span> : " (next)"}
              </span>
            </li>
          ))}
        </ol>
      </Paper>
    </>
  );
}

const CONVERSIONS = [["MOV", "MP4"], ["HEIC", "JPG"], ["WAV", "MP3"], ["DOCX", "PDF"]] as const;

function Machine() {
  const { act, listen, shout } = useScene();
  const [pick, setPick] = useState(0);
  const [made, setMade] = useState<number | null>(null);
  const busy = useRef(0);
  const run = () => {
    // One file on the belt at a time.
    if (performance.now() < busy.current) return;
    busy.current = performance.now() + 3400;
    const [from, to] = CONVERSIONS[pick];
    act({ type: "convert", from, to });
    shout("Shift!");
    setMade(pick);
  };
  const change = () => {
    if (performance.now() < busy.current) return;
    const following = (pick + 1) % CONVERSIONS.length;
    setPick(following);
    setMade(null);
    act({ type: "draft", text: CONVERSIONS[following][0] });
  };
  useTouched(listen, (event) => {
    if (event.type === "press") run();
    if (event.type === "next") change();
  });
  useEffect(() => act({ type: "draft", text: CONVERSIONS[0][0] }), [act]);
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Shift" && !event.repeat) latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <Paper>
        <p>
          {made === null
            ? `A ${CONVERSIONS[pick][0]} is on the belt. Hit the big Shift key, or the one on your keyboard.`
            : `${CONVERSIONS[made][1]} saved beside the ${CONVERSIONS[made][0]}. The original stays.`}
        </p>
        <p className="text-base">Click the file to swap it for another.</p>
      </Paper>
      <div className={BY_KEYS}>
        <Bench>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={CHOICE} onClick={run}>Hit Shift</button>
            <button type="button" className={CHOICE} onClick={change}>Swap the file</button>
          </div>
        </Bench>
      </div>
    </>
  );
}

const ESCROW_NOTE: Record<EscrowStage, string> = {
  empty: "The client pays for the consultation, and the fee goes in the vault.",
  held: "The fee is held. Grab the wheel and try to turn it.",
  closed: "The case is closed, so an admin may release the fee. Turn the wheel.",
  released: "Released to the provider.",
};

function Vault() {
  const { act, listen, shout } = useScene();
  const [stage, setStage] = useState<EscrowStage>("empty");
  const [refused, setRefused] = useState(false);
  const go = (to: EscrowStage) => {
    setStage(to);
    setRefused(false);
    act({ type: "escrow", stage: to });
  };
  const turn = () => {
    if (stage === "closed") {
      go("released");
      shout("Ka-chunk!");
    } else if (stage === "held") {
      setRefused(true);
      act({ type: "refuse" });
      shout("Clunk!");
    }
  };
  useTouched(listen, (event) => {
    if (event.type === "turned") turn();
  });
  useEffect(() => act({ type: "escrow", stage: "empty" }), [act]);
  return (
    <>
      <Paper>
        <p>{refused ? "It won’t move. Lexium only releases a fee once the case is resolved or closed." : ESCROW_NOTE[stage]}</p>
      </Paper>
      <Bench>
        <div className="flex flex-wrap gap-2">
          {stage === "empty" && <button type="button" className={CHOICE} onClick={() => go("held")}>Pay the fee</button>}
          {stage === "held" && <button type="button" className={CHOICE} onClick={() => go("closed")}>Close the case</button>}
          {stage === "released" && <button type="button" className={CHOICE} onClick={() => go("empty")}>Start again</button>}
          {(stage === "held" || stage === "closed") && (
            <div className={BY_KEYS}>
              <button type="button" className={CHOICE} onClick={turn}>Turn the wheel</button>
            </div>
          )}
        </div>
      </Bench>
    </>
  );
}

const START = [0, 0, 1, 0] as const;

function Board() {
  const { act, listen } = useScene();
  const [columns, setColumns] = useState<readonly number[]>(START);
  const [paid, setPaid] = useState<readonly number[]>([]);
  // The wall keeps its cards between visits; the strip starts over, so put them back.
  useEffect(() => START.forEach((column, id) => act({ type: "task", id, column })), [act]);
  const move = (id: number, column: number) => {
    setColumns(columns.map((c, i) => (i === id ? column : c)));
    act({ type: "task", id, column });
    // Ten points once per task, as on the real board.
    if (column === 2 && !paid.includes(id)) setPaid([...paid, id]);
  };
  useTouched(listen, (event) => {
    if (event.type === "task") move(event.id, event.column);
  });
  return (
    <>
      <Paper>
        <p>{paid.length === DEMO_TASKS.length ? "Board cleared." : "Drag the cards across to Complete. A click moves one along."}</p>
        <p className="font-display text-5xl leading-none tracking-wide">{paid.length * 10} XP</p>
        <p className="text-base">Ten for each completed task. The server awards it, under a daily cap.</p>
      </Paper>
      <div className={BY_KEYS}>
        <Bench>
          <ul className="space-y-2">
            {DEMO_TASKS.map((task, id) => (
              <li key={task} className="flex items-center justify-between gap-3">
                <span className="text-sm">
                  {task}: {TASK_COLUMNS[columns[id]]}
                </span>
                <button type="button" disabled={columns[id] === 2} onClick={() => move(id, columns[id] + 1)} className={CHOICE}>
                  {columns[id] === 0 ? "Start" : columns[id] === 1 ? "Complete" : "Done"}
                  <span className="sr-only"> {task}</span>
                </button>
              </li>
            ))}
          </ul>
        </Bench>
      </div>
    </>
  );
}

const LIST = new Intl.ListFormat("en", { type: "conjunction" });

function Tools() {
  const { act, listen } = useScene();
  const [skill, setSkill] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const pick = (name: string) => {
    const chosen = skill === name ? null : name;
    setSkill(chosen);
    act({ type: "skill", name: chosen, projects: chosen ? PROJECTS.filter((p) => p.stack.includes(chosen)).map((p) => p.slug) : [] });
  };
  useTouched(listen, (event) => {
    if (event.type === "skill") pick(event.name);
    if (event.type === "hover") setOver(event.name);
  });
  useEffect(() => () => act({ type: "skill", name: null, projects: [] }), [act]);
  const name = over ?? skill;
  const using = name ? PROJECTS.filter((p) => p.stack.includes(name)) : [];
  return (
    <>
      <Title>{name ?? "Tool wall"}</Title>
      <Paper>
        <p>
          {!name
            ? "Take a tool off the wall and the projects built with it light up across the cave."
            : using.length
              ? `Used in ${LIST.format(using.map((p) => p.title))}.`
              : "On the wall, but none of the four projects here use it."}
        </p>
      </Paper>
      <div className={BY_KEYS}>
        <Bench>
          {SKILL_GROUPS.map((group) => (
            <div key={group.id}>
              <h3 className="font-display text-xl leading-none tracking-wide">{group.title}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li key={item}>
                    <button type="button" aria-pressed={skill === item} onClick={() => pick(item)} className="min-h-11 border-2 border-steel px-3 text-sm text-silver aria-pressed:border-accent aria-pressed:text-bone">
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Bench>
      </div>
    </>
  );
}

function Lamp() {
  const { act, listen } = useScene();
  useTouched(listen, (event) => {
    if (event.type === "aim") act({ type: "aim", link: event.link });
    if (event.type !== "open") return;
    const link = PROFILE_LINKS[event.link];
    if (link) window.open(link.href, "_blank", "noopener,noreferrer");
    else window.location.href = `mailto:${CONTACT.email}`;
  });
  useEffect(() => () => act({ type: "aim", link: null }), [act]);
  const aim = (link: number) => ({
    onPointerEnter: () => act({ type: "aim", link }),
    onFocus: () => act({ type: "aim", link }),
  });
  return (
    <>
      <Title>Signal lamp</Title>
      <Paper>
        <p>Point at a name on the rock and the lamp finds it. Click to go there.</p>
      </Paper>
      <Bench>
        <div className="flex flex-wrap items-center justify-between gap-2" {...aim(PROFILE_LINKS.length)}>
          <a href={`mailto:${CONTACT.email}`} className="text-sm font-medium break-all underline decoration-accent decoration-2 underline-offset-4">
            {CONTACT.email}
          </a>
          <CopyEmail email={CONTACT.email} />
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {PROFILE_LINKS.map((link, i) => (
            <li key={link.id}>
              <a href={link.href} target="_blank" rel="noopener noreferrer" {...aim(i)} className="flex min-h-11 items-center justify-between gap-2 border-2 border-steel px-3 text-sm font-bold transition-colors duration-150 hover:border-accent">
                {link.label}
                <ArrowUpRight aria-hidden size={14} className="text-accent" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Bench>
    </>
  );
}

const [JOB] = EXPERIENCE;
const RECORD_SHOTS: readonly Shot[] = [
  { eye: [0, 4, 5], look: [0, 4.1, 10.7], fov: 46 },
  { eye: [3.7, 4.2, 5], look: [4.5, 4.3, 10.5], fov: 46 },
  { eye: [-3.7, 4.2, 5], look: [-4.5, 4.3, 10.5], fov: 46 },
];

/** Every stop's strip. Shots are in the station's own axes (see `Shot`). */
const BEATS: Record<StationId, readonly Beat[]> = {
  arrival: [
    {
      shot: { eye: [2, 2.4, 2.5], look: [0, 3.2, 14.6], fov: 50 },
      body: (
        <>
          <Title>Arrival</Title>
          <Paper>
            <p className="text-xl leading-snug font-medium">{ABOUT_COPY.headline}</p>
          </Paper>
        </>
      ),
    },
    {
      shot: { eye: [11.4, 2.7, 0.2], look: [17.4, 2.4, 0.4], fov: 46 },
      body: (
        <>
          {/* The same picture hangs in the cave; this one is for screen readers and small screens. */}
          <Image src="/images/about-portrait.webp" alt="Aditya Sharma sitting on a rock in a pine forest, looking off to the left." width={620} height={775} quality={60} sizes="8rem" className="mb-2 h-28 w-24 border-[3px] border-ink object-cover object-[50%_70%] md:sr-only" />
          <Paper>
            <p>{ABOUT_COPY.paragraphs[0]}</p>
          </Paper>
        </>
      ),
    },
    { shot: { eye: [12.4, 2.3, -2.4], look: [16.4, 1.2, 0.7], fov: 48 }, body: <Paper><p>{ABOUT_COPY.paragraphs[1]}</p></Paper> },
    {
      shot: null,
      body: (
        <div className="space-y-5 border-2 border-accent bg-ink p-5 text-bone">
          <dl className="grid grid-cols-2 gap-4">
            {ABOUT_COPY.stack.map(({ label, items }) => (
              <div key={label} className="border-t-2 border-accent pt-2">
                <dt className="text-sm text-silver">{label}</dt>
                <dd className="font-medium">{items}</dd>
              </div>
            ))}
          </dl>
          <ExternalLink href={NAV_CTA.href} context="Aditya Sharma" variant="primary">{NAV_CTA.label}</ExternalLink>
        </div>
      ),
    },
  ],
  solace: [
    { shot: null, body: <Opening project={SOLACE} /> },
    { shot: { eye: [-0.6, 2.5, 4.2], look: [0.3, 1.75, 9], fov: 44 }, body: <Journal /> },
    { shot: { eye: [3.1, 3.2, 5.6], look: [4.7, 3.2, 10.6], fov: 44 }, side: "right", body: story(SOLACE) },
    { shot: { eye: [-4.6, 2.5, 1.4], look: [-12.2, 0.9, 1], fov: 54 }, body: <Phases /> },
    { shot: { eye: [-3.1, 3.2, 5.6], look: [-4.7, 3.2, 10.6], fov: 44 }, body: <Closing project={SOLACE} /> },
  ],
  recaster: [
    { shot: null, body: <Opening project={RECASTER} /> },
    { shot: { eye: [0.8, 3.6, 0.6], look: [0, 1.7, 9], fov: 52 }, body: <Machine /> },
    { shot: { eye: [3.5, 4.1, 5.8], look: [4.8, 4.1, 10.9], fov: 44 }, side: "right", body: story(RECASTER) },
    { shot: { eye: [-3.5, 4.1, 5.8], look: [-4.8, 4.1, 10.9], fov: 44 }, body: <Closing project={RECASTER} /> },
  ],
  lexium: [
    { shot: null, body: <Opening project={LEXIUM} /> },
    { shot: { eye: [-0.8, 3, 2.6], look: [0, 2.7, 9.2], fov: 46 }, body: <Vault /> },
    { shot: { eye: [4.1, 3.5, 6.2], look: [5.4, 3.5, 10.4], fov: 44 }, side: "right", body: story(LEXIUM) },
    { shot: { eye: [-4.1, 3.5, 6.2], look: [-5.4, 3.5, 10.4], fov: 44 }, body: <Closing project={LEXIUM} /> },
  ],
  cursus: [
    { shot: null, body: <Opening project={CURSUS} /> },
    { shot: { eye: [0, 3.5, 0.4], look: [0, 3.2, 9.8], fov: 50 }, body: <Board /> },
    { shot: { eye: [2.4, 3.4, -1.5], look: [1, 3.2, 9.8], fov: 50 }, side: "right", body: story(CURSUS) },
    { shot: { eye: [-2.4, 3, -3], look: [0, 3.2, 9.8], fov: 50 }, body: <Closing project={CURSUS} /> },
  ],
  records: [
    {
      shot: null,
      body: (
        <>
          <Title>{stationById("records").name}</Title>
          <Paper>
            <p>One internship, and two themes built with friends. Pick a board off the wall.</p>
          </Paper>
        </>
      ),
    },
    {
      shot: RECORD_SHOTS[0],
      body: (
        <>
          <Title>{JOB.organization}</Title>
          <Paper>
            <p className="font-bold">
              {JOB.role}, {JOB.period}
            </p>
            <ul className="list-disc space-y-2 pl-5 text-base">
              {JOB.highlights.map((text) => (
                <li key={text}>
                  <Marked text={text} marks={JOB.marks} />
                </li>
              ))}
            </ul>
          </Paper>
          {JOB.certificateUrl && (
            <Bench>
              <ExternalLink href={JOB.certificateUrl} context={JOB.organization}>Certificate</ExternalLink>
            </Bench>
          )}
        </>
      ),
    },
    ...COLLABORATIONS.map((work, i): Beat => ({
      shot: RECORD_SHOTS[i + 1],
      side: i ? "left" : "right",
      body: (
        <>
          <Title>{work.site}</Title>
          <Paper>
            <p className="font-bold">
              {work.name}. My part: {work.part}
            </p>
            <p>{work.summary}</p>
          </Paper>
          <Bench>
            <FactList facts={work.facts} variant="project" />
            <div className="flex flex-wrap gap-3 pt-1">
              <ExternalLink href={work.liveUrl} context={work.name} variant="primary">Live</ExternalLink>
              <ExternalLink href={work.storeUrl} context={work.name}>Store</ExternalLink>
            </div>
          </Bench>
        </>
      ),
    })),
  ],
  tools: [
    { shot: { eye: [0, 4, -1], look: [0, 3.9, 10.4], fov: 52 }, body: <Tools /> },
    {
      shot: { eye: [3, 2.4, 2], look: [0, 1.6, 9.6], fov: 50 },
      side: "right",
      body: (
        <>
          <Title>Foundations</Title>
          <Paper>
            <p>{CORE_FOUNDATIONS.join(", ")}</p>
          </Paper>
        </>
      ),
    },
  ],
  ledge: [
    { shot: null, body: <Paper><p>{WHY_COPY.paragraphs[0]}</p></Paper> },
    { shot: { eye: [4.6, 1.9, 5], look: [1, 1.8, 11], fov: 50 }, side: "right", body: <Paper><p>{WHY_COPY.paragraphs[1]}</p></Paper> },
    { shot: { eye: [0, 3, 6.5], look: [0, 7, 18], fov: 58 }, body: <Paper><p className="font-display text-4xl leading-tight tracking-wide">{WHY_COPY.closing}</p></Paper> },
  ],
  signal: [{ shot: { eye: [0, 3.2, -6], look: [0, 11.5, 20], fov: 60 }, body: <Lamp /> }],
};
