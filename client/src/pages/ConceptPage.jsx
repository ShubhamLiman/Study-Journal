import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, ExternalLink, FileCode2, Play } from 'lucide-react';
import { fetchConcept, fetchCourse } from '../api.js';
import { learnHref } from '../router.js';
import { useDone } from '../courseMarks.js';
import { useAsync } from '../useAsync.js';
import MiniMarkdown, { InlineText } from '../components/MiniMarkdown.jsx';
import CodeViewer from '../components/CodeViewer.jsx';
import CopyButton from '../components/CopyButton.jsx';
import ConceptPlayer from '../components/ConceptPlayer.jsx';
import TestPlayer from '../components/TestPlayer.jsx';
import ConceptDiagram from '../components/ConceptDiagram.jsx';
import { Quiz, Task } from '../components/course/Exercises.jsx';
import EndBlock from '../components/course/EndBlock.jsx';
import { DoneMark } from '../components/course/Parts.jsx';
import ApproachSwitch from '../components/ApproachSwitch.jsx';
import VersionCompare from '../components/VersionCompare.jsx';
import { numberWord } from '../approaches.js';
import { ErrorState, Loading } from '../components/Status.jsx';
import { BackLink, Section, SectionNav, fmtDate, scrollToId } from '../components/PageParts.jsx';

const SECTIONS = [
  { id: 'idea', label: 'Idea' },
  { id: 'player', label: 'Run it' },
  { id: 'turn', label: 'Your turn' },
  { id: 'check', label: 'Check' },
  { id: 'code', label: 'Author\'s code' },
];

// "concurrency/channelsum/main.go" -> "channelsum"; the file name when all files are in the same folder
function tabLabel(p, files) {
  const folder = (x) => String(x).split('/').slice(0, -1).join('/');
  const parts = String(p).split('/');
  return parts.length > 1 && files.some((f) => folder(f.path) !== folder(p)) ? parts[parts.length - 2] : parts[parts.length - 1];
}

function BulletPanel({ title, items }) {
  return (
    <div className="panel p-5">
      <h3 className="mb-3 text-base font-bold text-ink">{title}</h3>
      <ul className="space-y-2.5">
        {items.map((t, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="mt-2.5 h-1.5 w-1.5 flex-none rounded-full bg-dim" aria-hidden />
            <span className="leading-relaxed text-ink"><InlineText text={t} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The author's own file, as it is in LEARN_GO (only on the author's computer). */
function AuthorCode({ files }) {
  const [index, setIndex] = useState(0);
  if (!files.length) return <p className="text-muted">No code files are linked to this concept.</p>;
  const f = files[Math.min(index, files.length - 1)];
  const has = typeof f.code === 'string';

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        {files.length > 1 ? (
          <div role="tablist" aria-label="The author's Go files" className="flex flex-wrap gap-1">
            {files.map((x, i) => (
              <button
                key={`${x.path}@${x.commit ?? ''}`}
                role="tab"
                type="button"
                aria-selected={x === f}
                onClick={() => setIndex(i)}
                className={`min-h-9 rounded-lg px-3 text-sm ${
                  x === f ? 'bg-ink font-bold text-board dark:bg-frame dark:text-ink' : 'text-muted hover:bg-ghost hover:text-ink'
                }`}
              >
                {tabLabel(x.path, files)}
              </button>
            ))}
          </div>
        ) : <span />}
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            <code className="font-mono">LEARN_GO/{f.path}</code>
            {f.commit && <> as it was in commit <code className="font-mono">{f.commit}</code></>}
          </span>
          {has && <CopyButton text={f.code} />}
        </div>
      </div>
      <div className="p-2">
        {has ? (
          <CodeViewer code={f.code} lang="go" label={`The author's code: ${f.path}`} />
        ) : (
          <div className="px-6 py-12 text-center">
            <FileCode2 className="mx-auto mb-3 text-dim" size={28} aria-hidden />
            <p className="font-bold text-ink">{f.commit ? 'This older version could not be read.' : "This file isn't here yet."}</p>
            {f.commit ? (
              <p className="mx-auto mt-1 max-w-md text-sm text-muted">Git did not find commit <code className="font-mono">{f.commit}</code> in the LEARN_GO folder.</p>
            ) : <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              Save the Go file at <code className="rounded bg-ghost px-1.5 py-0.5 font-mono text-[15px] text-now-ink">LEARN_GO/{f.path}</code> and refresh this page.
            </p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Lines of "go test" output, and what each one says. */
function ReadingOutput({ rows }) {
  return (
    <div className="mt-10">
      <h3 className="mb-4 text-base font-bold text-ink">Reading the output of go test</h3>
      <dl className="panel m-0 divide-y divide-line">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-1 px-5 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <dt className="whitespace-pre-wrap break-words font-mono text-[15px] text-ink [tab-size:4]">{r.text}</dt>
            <dd className="m-0 leading-relaxed text-ink"><InlineText text={r.meaning} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The program around the tested code, for a project of the author's own: its main file, and what it answers. */
function Project({ project }) {
  return (
    <div className="mt-10">
      <h3 className="mb-2 text-base font-bold text-ink">The whole program</h3>
      <p className="mb-4 max-w-5xl leading-relaxed text-ink"><InlineText text={project.text} /></p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="panel self-start overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2 text-sm text-muted">
            <code className="font-mono">{project.file.name}</code>
            <CopyButton text={project.file.code} />
          </div>
          <div className="p-2"><CodeViewer code={project.file.code} lang="go" label={project.file.name} /></div>
        </div>
        <ol className="panel m-0 list-none divide-y divide-line self-start p-0">
          {project.runs.map((r) => (
            <li key={r.command} className="px-5 py-4">
              <pre className="m-0 whitespace-pre-wrap break-words font-mono text-[15px] leading-relaxed"><span className="font-bold text-ink"><span className="select-none text-muted">&gt; </span>{r.command}</span>{`\n${r.output}`}</pre>
              <p className="mt-2 leading-relaxed text-muted"><InlineText text={r.meaning} /></p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const capital = (s) => String(s).replace(/^./, (x) => x.toUpperCase());

// place: where the page stands in the course (stage, number, previous, next)
function Page({ c, place }) {
  const course = useAsync(fetchCourse, []).data; // only for the end block
  const { done } = useDone();
  useEffect(() => { document.title = `${c.title} · Study Journal`; }, [c.title]);
  // A concept the learner programmed more than once has versions; everything below the header belongs to one of them.
  const versions = Array.isArray(c.versions) && c.versions.length > 1 ? c.versions : null;
  const [vi, setVi] = useState(0);
  const v = versions ? versions[Math.min(vi, versions.length - 1)] : c;
  const rules = Array.isArray(v.rules) ? v.rules : [];
  const guaranteed = Array.isArray(v.guaranteed) ? v.guaranteed : [];
  const varies = Array.isArray(v.varies) ? v.varies : [];
  const files = Array.isArray(v.learnerCode) ? v.learnerCode : [];
  // diagram must be a real object with panels, or the section is left out
  const hasDiagram = Array.isArray(v.diagram?.panels) && v.diagram.panels.length > 0;
  // no linked files (the author read a program without saving one): no code section
  const hasCode = files.length > 0;
  const practice = c.practice;
  const notes = Array.isArray(practice?.authorNotes) ? practice.authorNotes : [];
  const count = versions?.length ?? 0;
  const isTest = c.kind === 'test'; // a page of Learn Go with Tests: its player runs "go test"
  const reading = isTest && Array.isArray(c.reading) ? c.reading : [];
  const lesson = isTest ? c.chapter : c.tour;
  // memo, so the section bar does not re-observe on every render
  const sections = useMemo(() => [
    ...(count ? [{ id: 'versions', label: `${capital(numberWord(count))} versions` }] : []),
    ...SECTIONS.filter((s) => (s.id === 'code' ? hasCode : practice || !['turn', 'check'].includes(s.id))),
  ], [count, hasCode, practice]);
  const versionSwitch = versions ? <ApproachSwitch approaches={versions} value={vi} onChange={setVi} label="Version" /> : null;

  return (
    <div className="pb-28">
      <div className="wrap pt-8">
        <BackLink href={learnHref}>All lessons</BackLink>

        <header className="mt-6">
          <div className="text-sm text-muted">Stage {place.stage}: {place.stageTitle}, lesson {place.number}{place.harder && ' (harder)'}{place.minutes ? `, about ${place.minutes} min` : ''}</div>
          <h1 className="mt-1 text-4xl font-bold text-ink sm:text-5xl">{c.title}</h1>
          {c.summary && <p className="mt-3 max-w-5xl text-lg text-muted">{c.summary}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            {c.taughtOn && (
              <span className="inline-flex items-center gap-1.5"><CalendarCheck size={14} aria-hidden /> The author learned this on {fmtDate(c.taughtOn)}{c.updatedOn && `, continued ${fmtDate(c.updatedOn)}`}</span>
            )}
            {c.project && <span>A project of the author’s own</span>}
            {lesson?.url && (
              <a href={lesson.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-now hover:underline">
                {isTest ? 'Learn Go with Tests' : 'A Tour of Go'}: {lesson.page || 'lesson'} <ExternalLink size={13} aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
          {done.has(place.id) && <DoneMark className="mt-3" />}
          <div className="mt-6">
            <a
              href="#player"
              onClick={(e) => { e.preventDefault(); scrollToId('player'); }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-now px-4 font-bold text-on-now hover:opacity-90"
            >
              <Play size={16} aria-hidden /> Run it
            </a>
          </div>
        </header>
      </div>

      <SectionNav sections={sections} />

      <main className="wrap mt-12 space-y-24">
        {versions && (
          <Section id="versions" title={`${capital(numberWord(count))} versions`}>
            <VersionCompare versions={versions} comparison={c.comparison} value={vi} onPick={(i) => { setVi(i); scrollToId('idea'); }} />
          </Section>
        )}

        <Section id="idea" title="Idea" aside={versionSwitch}>
          <div className={v.rust ? 'grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'max-w-5xl'}>
            <div className="text-[18px]"><MiniMarkdown text={v.explanation} /></div>
            {v.rust && (
              // closed: a beginner does not need Rust to follow the page
              <details className="panel self-start">
                <summary className="min-h-11 cursor-pointer rounded-xl px-5 py-2.5 text-base font-bold text-ink hover:bg-ghost">Compare with Rust (optional)</summary>
                <p className="px-5 pb-5 pt-1 leading-relaxed text-muted"><InlineText text={v.rust} /></p>
              </details>
            )}
          </div>

          {hasDiagram && (
            <div className="mt-8">
              {typeof v.diagram.title === 'string' && v.diagram.title && (
                <h3 className="mb-4 text-base font-bold text-ink">{v.diagram.title}</h3>
              )}
              <ConceptDiagram diagram={v.diagram} />
              {typeof v.diagram.caption === 'string' && v.diagram.caption && (
                <p className="mt-3 max-w-5xl leading-relaxed text-muted"><InlineText text={v.diagram.caption} /></p>
              )}
            </div>
          )}

          {rules.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-4 text-base font-bold text-ink">Key rules</h3>
              <ol className="grid gap-x-12 gap-y-4 lg:grid-cols-2">
                {rules.map((r, i) => (
                  <li key={i} className="flex gap-3.5">
                    <span className="hand grid h-8 w-8 flex-none place-items-center font-hand font-bold text-now">{i + 1}</span>
                    <span className="pt-1 leading-relaxed text-ink"><InlineText text={r} /></span>
                  </li>
                ))}
              </ol>
            </div>
          )}

        </Section>

        <Section id="player" title="Run it" tight aside={versionSwitch}>
          {isTest ? <TestPlayer concept={c} /> : <ConceptPlayer key={`${c.slug}:${v.id ?? ''}`} concept={v} />}
          {reading.length > 0 && <ReadingOutput rows={reading} />}
          {isTest && c.project && <Project project={c.project} />}
          {(guaranteed.length > 0 || varies.length > 0) && (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {guaranteed.length > 0 && <BulletPanel title="Always the same" items={guaranteed} />}
              {varies.length > 0 && <BulletPanel title="Can change between runs" items={varies} />}
            </div>
          )}
        </Section>

        {practice && (
          <>
            <Section id="turn" title="Your turn"><Task task={practice.task} /></Section>
            <Section id="check" title="Check yourself"><Quiz check={practice.check} /></Section>
          </>
        )}

        {files.length > 0 && (
          <Section id="code" title="The author's code" subtitle="Read live from the LEARN_GO folder." aside={versionSwitch}>
            <AuthorCode key={`${c.slug}:${v.id ?? ''}`} files={files} />
          </Section>
        )}
        {notes.length > 0 && (
          // closed: it is about one person's runs and mistakes, not needed to follow the page
          <details className="panel max-w-5xl">
            <summary className="min-h-11 cursor-pointer rounded-xl px-5 py-2.5 text-base font-bold text-ink hover:bg-ghost">From the author's study notes (optional)</summary>
            <ul className="list-disc space-y-2 px-5 pb-5 pl-10 pt-1 leading-relaxed text-muted marker:text-dim">
              {notes.map((n, i) => <li key={i}><InlineText text={n} /></li>)}
            </ul>
          </details>
        )}
        <EndBlock lesson={place} course={course} />
      </main>
    </div>
  );
}

/** A lesson of the course that is a concept page: its content is in data/concepts. */
export default function ConceptPage({ place }) {
  const { status, data, error, retry } = useAsync(() => fetchConcept(place.id), [place.id]);
  if (status === 'loading') return <Loading label="Loading lesson…" />;
  if (status === 'error') {
    return (
      <div className="wrap pt-8">
        <BackLink href={learnHref}>All lessons</BackLink>
        <ErrorState message={error?.message} onRetry={retry} />
      </div>
    );
  }
  return <Page c={data} place={place} />;
}
