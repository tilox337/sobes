import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  Suspense,
  lazy,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Atom,
  BadgeCheck,
  BookOpen,
  Bookmark,
  Boxes,
  Brain,
  Braces,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Clock3,
  Cloud,
  CloudUpload,
  CloudOff,
  Code2,
  CodeXml,
  Coffee,
  Container,
  CornerDownRight,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  Flame,
  FlaskConical,
  GitBranch,
  Globe2,
  HardDrive,
  HardDriveDownload,
  Info,
  Layers3,
  LibraryBig,
  Lightbulb,
  Link,
  LoaderCircle,
  LockKeyhole,
  LayoutDashboard,
  MessageSquare,
  MessageSquareText,
  Network,
  PartyPopper,
  Play,
  RotateCcw,
  Route,
  Save,
  ScanLine,
  Search,
  SearchX,
  Server,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sprout,
  SquareTerminal,
  Target,
  Terminal,
  Upload,
  Workflow,
  X,
} from "lucide-react";
import { topics, theoryQuestions, sources } from "./data/questions";
import { codingQuestions } from "./data/coding";
import { choiceQuestions } from "./data/choices";
import {
  useStore,
  patch,
  read,
  sync,
  saveConfig,
  disconnect,
  importBackup,
} from "./store";
import {
  getRecord,
  getActivity,
  getStreak,
  dateKey,
  dueForReview,
  gradePatch,
  questionStatus,
  makeReviewExport,
  choiceSubmission,
  validateFeedback,
} from "./core";
import "./styles.css";
const Editor = lazy(() => import("./Editor"));
const Icons = {
  Activity,
  Atom,
  BadgeCheck,
  BookOpen,
  Bookmark,
  Boxes,
  Brain,
  Braces,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Clock3,
  Cloud,
  CloudUpload,
  CloudOff,
  Code2,
  CodeXml,
  Coffee,
  Container,
  CornerDownRight,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  Flame,
  FlaskConical,
  GitBranch,
  Globe2,
  HardDrive,
  HardDriveDownload,
  Info,
  Layers3,
  LibraryBig,
  Lightbulb,
  Link,
  LoaderCircle,
  LockKeyhole,
  LayoutDashboard,
  MessageSquare,
  MessageSquareText,
  Network,
  PartyPopper,
  Play,
  RotateCcw,
  Route,
  Save,
  ScanLine,
  Search,
  SearchX,
  Server,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sprout,
  SquareTerminal,
  Target,
  Terminal,
  Upload,
  Workflow,
  X,
};
export const questions = [
  ...theoryQuestions,
  ...codingQuestions,
  ...choiceQuestions,
];
const topicMap = Object.fromEntries(topics.map((t) => [t.id, t]));
const grades = { again: "Повторить", partial: "Почти понял", know: "Знаю" };
const nav = [
  ["home", "LayoutDashboard", "Мой путь"],
  ["catalog", "LibraryBig", "Все вопросы"],
  ["review", "RotateCcw", "Повторение"],
  ["stats", "ChartNoAxesCombined", "Мой прогресс"],
];
function Icon({ name, size = 20, ...props }) {
  const Component = Icons[name] || Icons.Code2;
  return <Component size={size} strokeWidth={1.7} {...props} />;
}
function download(value, name) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function App() {
  const { state, config, status } = useStore();
  const [page, setPage] = useState("home");
  const [session, setSession] = useState(null);
  const [toast, setToast] = useState("");
  const [filters, setFilters] = useState({
    query: "",
    topic: "all",
    status: "all",
    level: "all",
    type: "all",
  });
  const activity = useMemo(() => getActivity(state), [state]);
  const answered = questions.filter((q) => getRecord(state, q.id).submittedAt);
  const due = questions.filter((q) => dueForReview(getRecord(state, q.id)));
  const todayCount = activity[dateKey()] || 0;
  const prefs = getRecord(state, "preferences");
  const goal = prefs.goal || 5;
  const savedSession = getRecord(state, "session").current;
  function announce(message) {
    setToast(message);
  }
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  function start(ids, mode = "practice") {
    if (!ids.length) {
      announce("Здесь пока нет вопросов для занятия");
      return;
    }
    const next = { ids, index: 0, mode, startedAt: Date.now(), done: false };
    patch("session", { current: next });
    setSession(next);
  }
  function resume() {
    if (
      savedSession &&
      !savedSession.done &&
      savedSession.ids?.every((id) => questions.some((q) => q.id === id))
    )
      setSession(savedSession);
  }
  function navigate(next) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function practice() {
    const priority = [
      ...due,
      ...questions.filter((q) => !getRecord(state, q.id).submittedAt),
    ];
    start([...new Set(priority.map((q) => q.id))].slice(0, goal));
  }
  function diagnose() {
    start(
      topics.map((t) => theoryQuestions.find((q) => q.topic === t.id).id),
      "diagnostic",
    );
  }
  function commute() {
    const pending = choiceQuestions.filter(
      (q) =>
        !getRecord(state, q.id).submittedAt ||
        dueForReview(getRecord(state, q.id)),
    );
    // Interleave topics rather than asking all four questions from one topic.
    const ordered = [...pending].sort(
      (a, b) => Number(a.id.slice(-2)) - Number(b.id.slice(-2)),
    );
    start(
      (ordered.length ? ordered : choiceQuestions)
        .slice(0, goal)
        .map((q) => q.id),
      "commute",
    );
  }
  function openQuestion(id, ids) {
    start(ids || [id], "browse");
    const next = {
      ...read("session").current,
      index: (ids || [id]).indexOf(id),
    };
    patch("session", { current: next });
    setSession(next);
  }
  const pct = Math.round((answered.length / questions.length) * 100);
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("home");
          }}
          aria-label="Собес — главная"
        >
          <span className="brand-mark">
            <Icon name="CodeXml" size={24} />
          </span>
          собес<span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">ЛИЧНОЕ ПРОСТРАНСТВО</div>
        <nav className="desktop-nav">
          {nav.map(([id, icon, label]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => navigate(id)}
            >
              <Icon name={icon} />
              <span>{label}</span>
              {id === "review" && due.length > 0 && <b>{due.length}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-course">
          <div>
            <span className="tiny-label">ТВОЯ ЦЕЛЬ</span>
            <Icon name="Sparkles" size={17} />
          </div>
          <strong>Первый оффер</strong>
          <p>Один вопрос ближе.</p>
          <div className="progress-track">
            <i style={{ width: `${pct}%` }} />
          </div>
          <small>
            {answered.length} из {questions.length} вопросов
          </small>
        </div>
        <div className="sidebar-bottom">
          <button
            className={
              page === "settings" ? "nav-settings active" : "nav-settings"
            }
            onClick={() => navigate("settings")}
          >
            <Icon name="Settings2" />
            Настройки
          </button>
          <div className="profile">
            <span className="avatar">Я</span>
            <div>
              <strong>Будущий разработчик</strong>
              <small>Junior → Middle</small>
            </div>
            <Icon name="ChevronsUpDown" size={16} />
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Подготовка к собеседованию</span>
            <Icon name="ChevronRight" size={14} />
            <strong>
              {page === "settings"
                ? "Настройки"
                : nav.find((n) => n[0] === page)?.[2]}
            </strong>
          </div>
          <a
            className="mobile-brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              navigate("home");
            }}
          >
            собес<span>.</span>
          </a>
          <div className="topbar-right">
            <button
              className={`sync-pill ${status.phase}`}
              onClick={() =>
                config.key
                  ? sync().catch((e) => announce(e.message))
                  : navigate("settings")
              }
              title={status.message}
            >
              <Icon
                name={
                  status.phase === "syncing"
                    ? "LoaderCircle"
                    : status.phase === "error"
                      ? "CloudOff"
                      : config.key
                        ? "CloudUpload"
                        : "HardDrive"
                }
                size={16}
              />
              <span>
                {status.phase === "syncing"
                  ? "Синхронизация"
                  : status.phase === "error"
                    ? "Нет синхронизации"
                    : config.key
                      ? "JSONBin"
                      : "На устройстве"}
              </span>
            </button>
            <span className="top-separator" />
            <span className="streak">
              <Icon name="Flame" size={19} />
              {getStreak(activity)}
              <span>дней</span>
            </span>
          </div>
        </header>
        {status.storageError && (
          <div className="error-banner" role="alert">
            {status.storageError}
          </div>
        )}
        {status.phase === "error" && (
          <div className="error-banner" role="alert">
            {status.message}{" "}
            <button onClick={() => navigate("settings")}>Настроить</button>
          </div>
        )}
        <main className="content">
          {page === "home" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    МАЛЕНЬКИЕ ШАГИ. БОЛЬШОЙ ПРОГРЕСС.
                  </div>
                  <h1>
                    Твой следующий уровень<span>.</span>
                  </h1>
                  <p>От «вроде знаю» до уверенного ответа на собеседовании.</p>
                </div>
                <div className="date-badge">
                  <Icon name="CalendarDays" size={17} />
                  {new Intl.DateTimeFormat("ru", {
                    day: "numeric",
                    month: "long",
                  }).format(new Date())}
                </div>
              </div>
              <button className="commute-banner" onClick={commute}>
                <span className="path-icon blue">
                  <Icon name="Smartphone" size={23} />
                </span>
                <span>
                  <strong>В дороге</strong>
                  <small>
                    {choiceQuestions.length} вопросов с вариантами · без печати
                    · с объяснением
                  </small>
                </span>
                <span className="commute-action">Начать · {goal} вопросов</span>
                <Icon name="Play" size={19} />
              </button>
              <div className="home-top-grid">
                <section className="hero-card">
                  <div className="hero-copy">
                    <span className="chip">
                      <span className="live-dot" />
                      ТВОЙ ПУТЬ В BACKEND
                    </span>
                    <h2>
                      Знания есть.
                      <br />
                      Соберём их в систему.
                    </h2>
                    <p>
                      Практика, которая находит пробелы.
                      <br />В твоём темпе. Без лимита попыток.
                    </p>
                    <button
                      className="button lime"
                      onClick={
                        savedSession && !savedSession.done ? resume : practice
                      }
                    >
                      <Icon name="Play" size={18} />
                      {savedSession && !savedSession.done
                        ? "Продолжить занятие"
                        : "Начать занятие"}
                      <span className="button-shortcut">
                        {savedSession && !savedSession.done
                          ? `${savedSession.index + 1}/${savedSession.ids.length}`
                          : `${goal} вопросов`}
                      </span>
                    </button>
                    <small>
                      <Icon name="Clock3" size={13} />
                      Около {goal * 4} минут · теория + практика
                    </small>
                  </div>
                  <div className="hero-art" aria-hidden="true">
                    <div className="orbital orbital-one" />
                    <div className="orbital orbital-two" />
                    <div className="art-spark spark-one">✦</div>
                    <div className="art-spark spark-two">+</div>
                    <div className="code-tile tile-back">
                      <Icon name="Braces" size={48} />
                    </div>
                    <div className="code-tile tile-front">
                      <Icon name="Terminal" size={62} />
                    </div>
                    <div className="floating-label">
                      <Icon name="Check" size={14} />
                      +1 к уверенности
                    </div>
                    <div className="art-dots">
                      · · · · ·<br />· · · · ·<br />· · · · ·
                    </div>
                  </div>
                </section>
                <section className="daily-card">
                  <div className="section-title">
                    <h3>На сегодня</h3>
                    <span className="icon-box">
                      <Icon name="Target" size={18} />
                    </span>
                  </div>
                  <div
                    className="goal-ring"
                    style={{
                      "--progress": `${Math.min(todayCount / goal, 1) * 360}deg`,
                    }}
                  >
                    <div>
                      <strong>
                        {todayCount}
                        <span>/{goal}</span>
                      </strong>
                      <small>вопросов</small>
                    </div>
                  </div>
                  <h4>
                    {todayCount >= goal
                      ? "Цель достигнута!"
                      : "Немного лучше, чем вчера"}
                  </h4>
                  <p>
                    {todayCount >= goal
                      ? "Можно продолжить — ограничений нет."
                      : "Даже один ответ — уже шаг вперёд."}
                  </p>
                  <div className="week-row">
                    {weekDays(activity).map((d) => (
                      <div
                        key={d.key}
                        className={`${d.today ? "today" : ""} ${d.count ? "complete" : ""}`}
                      >
                        <small>{d.label}</small>
                        <span>
                          {d.count ? <Icon name="Check" size={13} /> : d.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <div className="stats-strip">
                <Stat
                  icon="CheckCheck"
                  value={answered.length}
                  label="вопросов пройдено"
                  color="lime"
                />
                <Stat
                  icon="Code2"
                  value={answered.filter((q) => q.type === "code").length}
                  label="задач с кодом"
                  color="purple"
                />
                <Stat
                  icon="RotateCcw"
                  value={due.length}
                  label="ждут повторения"
                  color="orange"
                />
                <Stat
                  icon="Layers3"
                  value={topics.length}
                  label="тем для изучения"
                  color="blue"
                />
              </div>
              <section className="path-section">
                <div className="section-heading">
                  <div>
                    <h2>С чего начнём?</h2>
                    <p>Выбери свой следующий шаг.</p>
                  </div>
                  <span className="muted meta">ТВОЙ ПЛАН ПОДГОТОВКИ</span>
                </div>
                <div className="path-grid">
                  <button className="path-card" onClick={diagnose}>
                    <span className="path-icon purple">
                      <Icon name="ScanLine" size={23} />
                    </span>
                    <div>
                      <span className="small-tag">РЕКОМЕНДУЕМ СНАЧАЛА</span>
                      <h3>Проверить базу</h3>
                      <p>
                        18 вопросов помогут найти
                        <br />
                        точки роста по каждой теме.
                      </p>
                      <span className="path-meta">
                        Диагностика <span>·</span> Без оценок за скорость
                      </span>
                    </div>
                    <Icon name="ChevronRight" size={20} />
                  </button>
                  <button
                    className="path-card"
                    onClick={() => {
                      setFilters({ ...filters, status: "unanswered" });
                      navigate("catalog");
                    }}
                  >
                    <span className="path-icon lime">
                      <Icon name="Route" size={23} />
                    </span>
                    <div>
                      <span className="small-tag">ШАГ ЗА ШАГОМ</span>
                      <h3>Продолжить изучение</h3>
                      <p>
                        Разбирай новые темы
                        <br />и закрывай пробелы в знаниях.
                      </p>
                      <span className="path-meta">
                        {questions.length - answered.length} неотвеченных{" "}
                        <span>·</span> Junior и Middle
                      </span>
                    </div>
                    <Icon name="ChevronRight" size={20} />
                  </button>
                  <button
                    className="path-card"
                    onClick={() => navigate("review")}
                  >
                    <span className="path-icon orange">
                      <Icon name="Brain" size={23} />
                    </span>
                    <div>
                      <span className="small-tag">ЗАКРЕПИТЬ ЗНАНИЯ</span>
                      <h3>Вспомнить сложное</h3>
                      <p>
                        Вернись к пропущенным
                        <br />и вопросам для повторения.
                      </p>
                      <span className="path-meta">
                        {due.length} к повторению <span>·</span> Без спешки
                      </span>
                    </div>
                    <Icon name="ChevronRight" size={20} />
                  </button>
                </div>
              </section>
              <section>
                <div className="section-heading">
                  <div>
                    <h2>
                      Карта знаний{" "}
                      <span className="count-label">{topics.length} тем</span>
                    </h2>
                    <p>Прочный фундамент для твоей первой работы.</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("catalog")}
                  >
                    Все вопросы
                    <Icon name="ChevronRight" size={16} />
                  </button>
                </div>
                <div className="topic-grid">
                  {topics.map((topic) => (
                    <TopicCard
                      key={topic.id}
                      topic={topic}
                      state={state}
                      onClick={() => {
                        setFilters({
                          ...filters,
                          topic: topic.id,
                          status: "all",
                        });
                        navigate("catalog");
                      }}
                    />
                  ))}
                </div>
              </section>
              <footer className="home-footer">
                <Icon name="Sprout" size={18} />
                <span>
                  Тебе не нужно знать всё. Нужно понимать чуть больше, чем
                  вчера.
                </span>
                <span>Сделано для твоего первого оффера</span>
              </footer>
            </>
          )}
          {(page === "catalog" || page === "review") && (
            <Catalog
              state={state}
              filters={filters}
              setFilters={setFilters}
              review={page === "review"}
              onOpen={openQuestion}
              onStart={start}
            />
          )}
          {page === "stats" && (
            <Progress
              state={state}
              activity={activity}
              onTopic={(id) => {
                setFilters({ ...filters, topic: id });
                navigate("catalog");
              }}
            />
          )}
          {page === "settings" && (
            <Settings
              state={state}
              config={config}
              status={status}
              announce={announce}
              goal={goal}
            />
          )}
        </main>
      </div>
      <nav className="mobile-nav">
        {nav.map(([id, icon, label]) => (
          <button
            key={id}
            className={page === id ? "active" : ""}
            onClick={() => navigate(id)}
          >
            <Icon name={icon} size={21} />
            <span>
              {id === "stats"
                ? "Прогресс"
                : id === "catalog"
                  ? "Вопросы"
                  : label}
            </span>
          </button>
        ))}
        <button
          className={page === "settings" ? "active" : ""}
          onClick={() => navigate("settings")}
        >
          <Icon name="Settings2" size={21} />
          <span>Настройки</span>
        </button>
      </nav>
      {session && (
        <Session
          session={session}
          setSession={setSession}
          state={state}
          announce={announce}
          onClose={() => setSession(null)}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="Info" size={18} />
          {toast}
          <button aria-label="Закрыть уведомление" onClick={() => setToast("")}>
            <Icon name="X" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
function weekDays(activity) {
  const today = new Date();
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    12,
  );
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return {
      key: dateKey(d),
      label: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i],
      day: d.getDate(),
      today: dateKey(d) === dateKey(today),
      count: activity[dateKey(d)] || 0,
    };
  });
}
function Stat({ icon, value, label, color }) {
  return (
    <div className="stat">
      <span className={`stat-icon ${color}`}>
        <Icon name={icon} size={21} />
      </span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
function TopicCard({ topic, state, onClick }) {
  const all = questions.filter((q) => q.topic === topic.id);
  const count = all.filter((q) => getRecord(state, q.id).submittedAt).length;
  return (
    <button className="topic-card" onClick={onClick}>
      <div className="topic-top">
        <span
          className="topic-icon"
          style={{ color: topic.color, background: `${topic.color}12` }}
        >
          <Icon name={topic.icon} size={23} />
        </span>
        <span className="topic-count">
          {count}/{all.length}
          <Icon name="ChevronRight" size={15} />
        </span>
      </div>
      <h3>{topic.name}</h3>
      <p>{topic.description}</p>
      <div className="progress-track">
        <i
          style={{
            width: `${(count / all.length) * 100}%`,
            background: topic.color,
          }}
        />
      </div>
      <small>
        {all.filter((q) => q.type === "code").length
          ? `${all.filter((q) => q.type === "code").length} задач с кодом`
          : "Теория и разбор примеров"}
        <span>Junior · Middle</span>
      </small>
    </button>
  );
}
function Catalog({ state, filters, setFilters, review, onOpen, onStart }) {
  const [visible, setVisible] = useState(30);
  const [reviewTab, setReviewTab] = useState("due");
  const base = review
    ? questions.filter((q) =>
        reviewTab === "skipped"
          ? getRecord(state, q.id).skipped &&
            !getRecord(state, q.id).submittedAt
          : reviewTab === "bookmarked"
            ? getRecord(state, q.id).bookmarked
            : dueForReview(getRecord(state, q.id)),
      )
    : questions;
  const list = base.filter((q) => {
    const a = getRecord(state, q.id),
      status = questionStatus(a);
    return (
      (filters.topic === "all" || q.topic === filters.topic) &&
      (filters.level === "all" || q.level === filters.level) &&
      (filters.type === "all" || q.type === filters.type) &&
      (review ||
        filters.status === "all" ||
        (filters.status === "unanswered"
          ? !a.submittedAt
          : filters.status === "bookmarked"
            ? a.bookmarked
            : status === filters.status)) &&
      `${q.title} ${topicMap[q.topic].name} ${q.prompt}`
        .toLocaleLowerCase("ru")
        .includes(filters.query.toLocaleLowerCase("ru"))
    );
  });
  useEffect(() => setVisible(30), [filters, reviewTab]);
  const update = (key, value) =>
    setFilters((prev) => ({ ...prev, [key]: value }));
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {review
              ? "ПОВТОРЕНИЕ — ТОЖЕ ПРОГРЕСС"
              : "ТВОЯ БАЗА ДЛЯ СОБЕСЕДОВАНИЙ"}
          </div>
          <h1>
            {review ? "Закрепляем знания" : "Вопросы без белых пятен"}
            <span>.</span>
          </h1>
          <p>
            {review
              ? "Пропущенное не потеряется. Сложное станет понятнее."
              : `${questions.length} вопросов и задач. Объясняй, пиши код, проверяй себя.`}
          </p>
        </div>
        <button
          className="button lime"
          onClick={() =>
            onStart(
              list.slice(0, 5).map((q) => q.id),
              review ? "review" : "practice",
            )
          }
          disabled={!list.length}
        >
          <Icon name="Play" size={17} />
          Занятие из 5 вопросов
        </button>
      </div>
      {review && (
        <div className="tabs">
          {[
            ["due", "К повторению"],
            ["skipped", "Пропущенные"],
            ["bookmarked", "Избранное"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={reviewTab === id ? "active" : ""}
              onClick={() => setReviewTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="filter-panel">
        <div className="search-field">
          <Icon name="Search" size={18} />
          <input
            aria-label="Поиск вопросов"
            placeholder="Найти вопрос или тему…"
            value={filters.query}
            onChange={(e) => update("query", e.target.value)}
          />
          {filters.query && (
            <button
              aria-label="Очистить поиск"
              onClick={() => update("query", "")}
            >
              <Icon name="X" size={16} />
            </button>
          )}
        </div>
        <div className="filter-row">
          <Select
            label="Тема"
            value={filters.topic}
            onChange={(v) => update("topic", v)}
            options={[
              ["all", "Все темы"],
              ...topics.map((t) => [t.id, t.name]),
            ]}
          />
          {!review && (
            <Select
              label="Статус"
              value={filters.status}
              onChange={(v) => update("status", v)}
              options={[
                ["all", "Все вопросы"],
                ["unanswered", "Неотвеченные"],
                ["answered", "Отвеченные"],
                ["skipped", "Пропущенные"],
                ["bookmarked", "Избранное"],
              ]}
            />
          )}
          <Select
            label="Уровень"
            value={filters.level}
            onChange={(v) => update("level", v)}
            options={[
              ["all", "Все уровни"],
              ["Junior", "Junior"],
              ["Middle", "Middle"],
            ]}
          />
          <Select
            label="Формат"
            value={filters.type}
            onChange={(v) => update("type", v)}
            options={[
              ["all", "Все форматы"],
              ["choice", "С вариантами"],
              ["theory", "Только теория"],
              ["code", "Написать код"],
            ]}
          />
          <button
            className="reset-filters"
            onClick={() =>
              setFilters({
                query: "",
                topic: "all",
                status: "all",
                level: "all",
                type: "all",
              })
            }
          >
            Сбросить
          </button>
        </div>
      </div>
      <div className="list-heading">
        <span>
          Найдено: <strong>{list.length}</strong>
        </span>
        <span>
          <Icon name="Save" size={14} />
          Черновики сохраняются автоматически
        </span>
      </div>
      <div className="question-list">
        {list.slice(0, visible).map((q) => {
          const a = getRecord(state, q.id);
          const topic = topicMap[q.topic];
          return (
            <button
              className="question-row"
              key={q.id}
              onClick={() =>
                onOpen(
                  q.id,
                  list.map((x) => x.id),
                )
              }
            >
              <span
                className={`question-status ${a.submittedAt ? "answered" : a.skipped ? "skipped" : ""}`}
              >
                <Icon
                  name={
                    a.submittedAt
                      ? "Check"
                      : a.skipped
                        ? "CornerDownRight"
                        : q.type === "code"
                          ? "Code2"
                          : "MessageSquare"
                  }
                  size={19}
                />
              </span>
              <div className="question-row-copy">
                <div className="question-tags">
                  <span style={{ color: topic.color }}>{topic.name}</span>
                  <span>{q.level}</span>
                  {q.type === "code" && <span className="code-tag">Код</span>}
                  {q.type === "choice" && (
                    <span className="code-tag">Варианты</span>
                  )}
                </div>
                <h3>{q.title}</h3>
                <small>
                  {a.submittedAt
                    ? grades[a.grade] || "Ответ сохранён"
                    : a.skipped
                      ? "Пропущен"
                      : a.text || a.code || a.selectedOption
                        ? "Есть черновик"
                        : `${q.minutes} мин · ${q.type === "code" ? "Практическая задача" : q.type === "choice" ? "Выбери вариант" : "Ответ своими словами"}`}
                  {a.referenceViewed ? " · Эталон просмотрен" : ""}
                </small>
              </div>
              {a.bookmarked && (
                <Icon name="Bookmark" size={16} className="bookmark-icon" />
              )}
              <Icon name="ChevronRight" size={19} />
            </button>
          );
        })}
      </div>
      {!list.length && (
        <Empty
          icon="SearchX"
          title={review ? "Пока всё спокойно" : "Ничего не найдено"}
          text={
            review
              ? "Ответь на вопросы и отметь сложные — они появятся здесь. Или выбери вкладку «Пропущенные»."
              : "Попробуй изменить поиск или сбросить фильтры."
          }
        />
      )}
      {visible < list.length && (
        <button
          className="button secondary load-more"
          onClick={() => setVisible((v) => v + 30)}
        >
          Показать ещё 30 · осталось {list.length - visible}
        </button>
      )}
    </>
  );
}
function Select({ label, value, onChange, options }) {
  return (
    <label className="select-wrap">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      <Icon name="ChevronDown" size={14} />
    </label>
  );
}
function Empty({ icon, title, text }) {
  return (
    <div className="empty-state">
      <span>
        <Icon name={icon} size={30} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function Progress({ state, activity, onTopic }) {
  const answers = questions.map((q) => getRecord(state, q.id));
  const completed = answers.filter((a) => a.submittedAt).length;
  const known = answers.filter(
    (a) => a.submittedAt && a.grade === "know",
  ).length;
  const gradeCount = (grade) =>
    answers.filter((a) => a.submittedAt && a.grade === grade).length;
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (83 - i));
    return { key: dateKey(d), n: activity[dateKey(d)] || 0 };
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ПРОГРЕСС, КОТОРЫЙ ВИДНО</div>
          <h1>
            Каждый ответ считается<span>.</span>
          </h1>
          <p>Здесь твой путь, а не рейтинг среди других людей.</p>
        </div>
      </div>
      <div className="stats-strip">
        <Stat
          icon="CheckCheck"
          value={completed}
          label="вопросов пройдено"
          color="lime"
        />
        <Stat
          icon="BadgeCheck"
          value={known}
          label="уверенных ответов"
          color="purple"
        />
        <Stat
          icon="Flame"
          value={getStreak(activity)}
          label="дней подряд"
          color="orange"
        />
        <Stat
          icon="CalendarCheck"
          value={Object.keys(activity).length}
          label="дней с практикой"
          color="blue"
        />
      </div>
      <div className="progress-grid">
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Ритм занятий</h2>
              <p>Последние 12 недель · день по местному времени</p>
            </div>
            <Icon name="Activity" size={21} />
          </div>
          <div className="heatmap">
            {days.map((d) => (
              <span
                key={d.key}
                title={`${d.key}: ${d.n} ответов`}
                className={
                  d.n >= 5
                    ? "heat-3"
                    : d.n >= 2
                      ? "heat-2"
                      : d.n
                        ? "heat-1"
                        : ""
                }
              />
            ))}
          </div>
          <div className="heatmap-legend">
            Меньше <i />
            <i className="heat-1" />
            <i className="heat-2" />
            <i className="heat-3" /> Больше
          </div>
        </section>
        <section className="panel">
          <h2>Результаты и самооценка</h2>
          <p className="muted">
            Варианты проверяются автоматически. Текст и код оцениваешь ты или ИИ
            при импорте проверки.
          </p>
          {Object.entries(grades).map(([id, label]) => (
            <div className="grade-bar" key={id}>
              <span>{label}</span>
              <div className="progress-track">
                <i
                  className={id}
                  style={{
                    width: `${completed ? (gradeCount(id) / completed) * 100 : 0}%`,
                  }}
                />
              </div>
              <strong>{gradeCount(id)}</strong>
            </div>
          ))}
          <p className="muted meta">
            Без оценки:{" "}
            {answers.filter((a) => a.submittedAt && !a.grade).length}
          </p>
        </section>
      </div>
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>По темам</h2>
            <p>Самооценка помогает выбирать следующие занятия.</p>
          </div>
        </div>
        <div className="topic-progress-list">
          {topics.map((t) => {
            const all = questions.filter((q) => q.topic === t.id);
            const done = all.filter(
              (q) => getRecord(state, q.id).submittedAt,
            ).length;
            const know = all.filter(
              (q) => getRecord(state, q.id).grade === "know",
            ).length;
            return (
              <button key={t.id} onClick={() => onTopic(t.id)}>
                <span
                  className="topic-icon"
                  style={{ color: t.color, background: `${t.color}12` }}
                >
                  <Icon name={t.icon} size={19} />
                </span>
                <div>
                  <strong>{t.name}</strong>
                  <div className="progress-track">
                    <i
                      style={{
                        width: `${(done / all.length) * 100}%`,
                        background: t.color,
                      }}
                    />
                  </div>
                </div>
                <span>
                  {done}/{all.length}
                  <small>Знаю: {know}</small>
                </span>
                <Icon name="ChevronRight" size={16} />
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
function Settings({ state, config, status, announce, goal }) {
  const [form, setForm] = useState(config);
  const [connecting, setConnecting] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const backupInput = useRef();
  const feedbackInput = useRef();
  async function connect(initialize = false) {
    setConnecting(true);
    try {
      saveConfig(form);
      await sync({ initialize });
      announce("Подключено. Прогресс синхронизирован.");
    } catch (e) {
      announce(e.message);
    } finally {
      setConnecting(false);
    }
  }
  async function importFile(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Файл больше 5 МБ");
      const data = JSON.parse(await file.text());
      if (kind === "backup") {
        importBackup(data);
        announce("Резервная копия объединена с прогрессом");
      } else {
        const reviews = validateFeedback(data, questions);
        let applied = 0;
        for (const r of reviews) {
          const a = read(r.id);
          if (a.submittedAt !== r.revision) continue;
          patch(r.id, {
            ...gradePatch(r.grade),
            feedback: r.feedback,
            feedbackRevision: r.revision,
          });
          applied++;
        }
        announce(
          `Проверок импортировано: ${applied}. Устаревших пропущено: ${reviews.length - applied}.`,
        );
      }
    } catch (e) {
      announce(
        e instanceof SyntaxError ? "Не удалось прочитать JSON-файл" : e.message,
      );
    }
  }
  const [link, setLink] = useState("");
  async function makeDeviceLink() {
    if (!config.key) {
      announce("Сначала подключи JSONBin");
      return;
    }
    const payload = btoa(
      String.fromCharCode(...new TextEncoder().encode(JSON.stringify(config))),
    );
    const url = `${location.href.split("#")[0]}#connect=${payload}`;
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      announce(
        "Ссылка скопирована. Она содержит ключ — открой только на своём устройстве.",
      );
    } catch {
      announce("Ссылка готова — скопируй её ниже.");
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ВСЁ ПОД ТЕБЯ</div>
          <h1>
            Твоё пространство<span>.</span>
          </h1>
          <p>Одни знания. Один прогресс. На любом твоём устройстве.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-title">
            <span className="path-icon blue">
              <Icon name="Cloud" size={22} />
            </span>
            <div>
              <h2>Синхронизация JSONBin</h2>
              <p>Телефон и компьютер продолжают с одного места.</p>
            </div>
          </div>
          <div className={`connection-status ${status.phase}`}>
            <Icon
              name={status.phase === "error" ? "CloudOff" : "HardDriveDownload"}
              size={18}
            />
            <div>
              <strong>{status.message}</strong>
              {status.lastSync && (
                <small>
                  Последний обмен:{" "}
                  {new Date(status.lastSync).toLocaleTimeString("ru", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              )}
            </div>
          </div>
          <label className="field-label">
            Bin ID
            <input
              value={form.binId}
              onChange={(e) => setForm({ ...form, binId: e.target.value })}
              spellCheck="false"
              autoComplete="off"
            />
          </label>
          <label className="field-label">
            Тип ключа
            <Select
              label="Тип ключа"
              value={form.keyType}
              onChange={(v) => setForm({ ...form, keyType: v })}
              options={[
                ["access", "X-Access-Key (чтение и запись)"],
                ["master", "X-Master-Key"],
              ]}
            />
          </label>
          <label className="field-label">
            API-ключ
            <div className="password-field">
              <input
                type={showKey ? "text" : "password"}
                value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value })}
                autoComplete="off"
                spellCheck="false"
                placeholder="Ключ хранится только в этом браузере"
              />
              <button
                aria-label={showKey ? "Скрыть ключ" : "Показать ключ"}
                onClick={() => setShowKey(!showKey)}
              >
                <Icon name={showKey ? "EyeOff" : "Eye"} size={19} />
              </button>
            </div>
          </label>
          <div className="button-row">
            <button
              className="button lime"
              disabled={connecting}
              onClick={() => connect()}
            >
              <Icon name={connecting ? "LoaderCircle" : "Link"} size={17} />
              {connecting ? "Подключаем…" : "Подключить и синхронизировать"}
            </button>
            {config.key && (
              <button
                className="button secondary"
                onClick={() => {
                  disconnect();
                  setForm({ ...form, key: "" });
                  announce("Отключено. Локальные ответы сохранены.");
                }}
              >
                Отключить
              </button>
            )}
          </div>
          <button
            className="text-button init-button"
            disabled={connecting}
            onClick={() => connect(true)}
          >
            Инициализировать пустой bin
          </button>
          <div className="info-box">
            <Icon name="Info" size={18} />
            <p>
              Ключ не входит в исходники и сборку. На другом устройстве введи те
              же данные или используй ссылку ниже. Офлайн-ответы сохраняются в
              браузере, обмен с облаком — после изменений и примерно раз в
              минуту при открытой вкладке.
            </p>
          </div>
          <p className="muted meta">
            Разные ответы объединяются; у одного изменённого поля побеждает
            более поздняя версия. Для одного вопроса лучше дождаться
            синхронизации перед сменой устройства. JSONBin не предоставляет
            атомарную запись: строго одновременное редактирование на двух
            устройствах может потребовать восстановления из резервной копии.
          </p>
          <button className="button secondary" onClick={makeDeviceLink}>
            <Icon name="Smartphone" size={17} />
            Подключить другое устройство
          </button>
          {link && (
            <label className="field-label secret-link">
              Личная ссылка содержит API-ключ. Не публикуй её.
              <textarea
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button className="text-button" onClick={() => setLink("")}>
                Скрыть ссылку
              </button>
            </label>
          )}
        </section>
        <div className="settings-stack">
          <section className="panel">
            <div className="panel-title">
              <span className="path-icon lime">
                <Icon name="Target" size={22} />
              </span>
              <div>
                <h2>Твой ритм</h2>
                <p>Цель мотивирует, а не ограничивает.</p>
              </div>
            </div>
            <label className="field-label">
              Вопросов в день
              <div className="goal-options">
                {[3, 5, 10, 15].map((n) => (
                  <button
                    key={n}
                    className={goal === n ? "active" : ""}
                    onClick={() => patch("preferences", { goal: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </label>
            <p className="muted">
              Можно заниматься дольше, пропускать и возвращаться. Никаких жизней
              и штрафов.
            </p>
          </section>
          <section className="panel">
            <div className="panel-title">
              <span className="path-icon purple">
                <Icon name="MessageSquareText" size={22} />
              </span>
              <div>
                <h2>Проверка с ИИ</h2>
                <p>Когда захочешь разобрать свои ответы.</p>
              </div>
            </div>
            <ol className="steps">
              <li>Выгрузи ответы и отправь JSON в этот чат.</li>
              <li>
                Попроси проверить и вернуть JSON по инструкции внутри файла.
              </li>
              <li>
                Импортируй проверку — оценки и комментарии синхронизируются.
              </li>
            </ol>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() => {
                  const data = makeReviewExport(state, questions);
                  if (!data.answers.length) {
                    announce("Сначала сохрани хотя бы один ответ");
                    return;
                  }
                  download(data, `sobes-answers-${dateKey()}.json`);
                }}
              >
                <Icon name="Download" size={17} />
                Выгрузить ответы
              </button>
              <button
                className="button secondary"
                onClick={() => feedbackInput.current.click()}
              >
                <Icon name="Upload" size={17} />
                Загрузить проверку
              </button>
            </div>
            <input
              hidden
              ref={feedbackInput}
              type="file"
              accept=".json,application/json"
              onChange={(e) => importFile(e, "feedback")}
            />
          </section>
          <section className="panel">
            <h2>Резервная копия</h2>
            <p className="muted">
              Все ответы, черновики и прогресс. API-ключ в копию не входит.
              Импорт объединяет данные.
            </p>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() =>
                  download(state, `sobes-backup-${dateKey()}.json`)
                }
              >
                <Icon name="Download" size={17} />
                Сохранить
              </button>
              <button
                className="button secondary"
                onClick={() => backupInput.current.click()}
              >
                <Icon name="Upload" size={17} />
                Восстановить
              </button>
            </div>
            <input
              hidden
              ref={backupInput}
              type="file"
              accept=".json,application/json"
              onChange={(e) => importFile(e, "backup")}
            />
          </section>
        </div>
      </div>
      <section className="panel sources">
        <h2>На что опираться при разборе</h2>
        <p className="muted">
          {questions.length} авторских вопросов для практики, а не рейтинг по
          статистике вакансий. Ориентиры не заменяют документацию; детали
          зависят от версий языка и среды.
        </p>
        <div>
          {sources.map(([name, url]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {name}
              <Icon name="ExternalLink" size={14} />
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
function ChoiceAnswer({ question, answer, onSelect }) {
  const checked = Boolean(
    answer.submittedAt && answer.submittedOption === answer.selectedOption,
  );
  const correct = answer.submittedOption === question.correctOption;
  return (
    <div className="choice-answer">
      <fieldset className="choice-options">
        <legend className="sr-only">Варианты ответа</legend>
        {question.options.map((option, index) => {
          const isCorrect = checked && option.id === question.correctOption;
          const isWrong =
            checked && option.id === answer.submittedOption && !correct;
          return (
            <label
              key={option.id}
              className={`choice-option ${answer.selectedOption === option.id ? "selected" : ""} ${isCorrect ? "correct" : ""} ${isWrong ? "incorrect" : ""}`}
            >
              <input
                type="radio"
                name={question.id}
                value={option.id}
                checked={answer.selectedOption === option.id}
                onChange={() => onSelect(option.id)}
              />
              <span className="choice-letter" aria-hidden="true">
                {String.fromCharCode(65 + index)}
              </span>
              <span>{option.text}</span>
              {isCorrect && <Icon name="Check" size={19} />}
              {isWrong && <Icon name="X" size={19} />}
            </label>
          );
        })}
      </fieldset>
      {checked && (
        <div
          className={`choice-result ${correct ? "correct" : "incorrect"}`}
          role="status"
        >
          <h3>
            <Icon name={correct ? "CheckCheck" : "Lightbulb"} size={20} />
            {correct ? "Верно!" : "Пока неверно — разберёмся"}
          </h3>
          {!correct && (
            <p>
              <strong>Правильный ответ: </strong>
              {
                question.options.find((o) => o.id === question.correctOption)
                  .text
              }
            </p>
          )}
          <p>{question.answer}</p>
          <small>
            {correct
              ? "Правильный выбор — хороший шаг. Попробуй мысленно объяснить причину."
              : "Этот вопрос попадёт в повторение. Можно выбрать другой вариант и проверить снова."}
          </small>
        </div>
      )}
    </div>
  );
}
function Session({ session, setSession, state, announce, onClose }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const q = questions.find((q) => q.id === session.ids[session.index]);
  const a = q ? getRecord(state, q.id) : {};
  const [reference, setReference] = useState(false);
  const [notes, setNotes] = useState(false);
  const [mobileTab, setMobileTab] = useState("answer");
  const [elapsed, setElapsed] = useState(0);
  const contentRef = useRef();
  useEffect(() => {
    const tick = () =>
      setElapsed(Math.floor((Date.now() - session.startedAt) / 60000));
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [session.startedAt]);
  useEffect(() => {
    setReference(false);
    setNotes(false);
    setMobileTab("answer");
    contentRef.current?.scrollTo(0, 0);
  }, [q?.id]);
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);
  function move(index) {
    const next = { ...session, index };
    patch("session", { current: next });
    setSession(next);
  }
  function next() {
    if (!a.submittedAt) patch(q.id, { skipped: true });
    if (session.index < session.ids.length - 1) move(session.index + 1);
    else {
      const done = { ...session, done: true };
      patch("session", { current: done });
      setSession(done);
    }
  }
  function submit() {
    if (q.type === "choice") {
      try {
        const submission = choiceSubmission(q, a.selectedOption);
        patch(q.id, submission);
        patch(`activity:${dateKey()}:${q.id}`, { completed: true });
        setReference(true);
        announce(
          submission.choiceCorrect
            ? "Верно! Объяснение — под вариантами."
            : "Пока неверно. Разберись в объяснении и попробуй снова.",
        );
      } catch (error) {
        announce(error.message);
      }
      return;
    }
    if (
      !(a.text || "").trim() &&
      !(a.code && a.code.trim() !== q.starter?.trim())
    ) {
      announce("Напиши ответ или решение. Можно также пропустить вопрос.");
      return;
    }
    const submittedAt = Date.now();
    patch(q.id, {
      submittedAt,
      submittedText: a.text || "",
      submittedCode: a.code || "",
      skipped: false,
      feedback: null,
      grade: null,
      nextReview: null,
    });
    patch(`activity:${dateKey()}:${q.id}`, { completed: true });
    announce("Ответ сохранён. Теперь можно открыть разбор и оценить себя.");
  }
  function skip() {
    if (!a.submittedAt) patch(q.id, { skipped: true });
    next();
  }
  const completed = session.ids.filter(
    (id) => getRecord(state, id).submittedAt,
  ).length;
  if (session.done || !q)
    return (
      <div className="session-overlay">
        <div className="session-complete">
          <span className="complete-icon">
            <Icon name="PartyPopper" size={46} />
          </span>
          <span className="eyebrow">ЕЩЁ ОДИН ШАГ СДЕЛАН</span>
          <h1>
            {session.mode === "diagnostic"
              ? "Диагностика пройдена."
              : "Хорошая работа."}
          </h1>
          <p>
            Ответов сохранено: {completed} из {session.ids.length}.<br />
            Пропущенные ждут в разделе «Повторение».
          </p>
          <div className="completion-stats">
            <span>
              <strong>{completed}</strong>ответов
            </span>
            <span>
              <strong>{elapsed}</strong>минут практики
            </span>
            <span>
              <strong>∞</strong>попыток впереди
            </span>
          </div>
          {session.mode === "diagnostic" && (
            <p className="muted">
              Открой разборы и оцени ответы. Темы с оценкой «Повторить» попадут
              в очередь повторения; результаты доступны в прогрессе.
            </p>
          )}
          <button className="button lime" onClick={onClose}>
            Вернуться к моему пути
          </button>
          <button
            className="text-button"
            onClick={() => {
              const s = { ...session, index: 0, done: false };
              patch("session", { current: s });
              setSession(s);
            }}
          >
            Вернуться к вопросам занятия
          </button>
        </div>
      </div>
    );
  const topic = topicMap[q.topic];
  const hasChanges =
    a.submittedAt &&
    ((state.records[q.id]?.text?.at || 0) > a.submittedAt ||
      (state.records[q.id]?.code?.at || 0) > a.submittedAt);
  return (
    <div
      className="session-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Занятие"
    >
      <header className="session-header">
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Закрыть занятие"
        >
          <Icon name="X" size={23} />
        </button>
        <div className="session-heading">
          <strong>
            {session.mode === "diagnostic"
              ? "Диагностика"
              : session.mode === "review"
                ? "Повторение"
                : session.mode === "commute"
                  ? "В дороге"
                  : "Практика"}
          </strong>
          <span>
            Вопрос {session.index + 1} из {session.ids.length}
          </span>
        </div>
        <div className="session-progress progress-track">
          <i style={{ width: `${(completed / session.ids.length) * 100}%` }} />
        </div>
        <span className="session-time">
          <Icon name="Clock3" size={16} />
          {elapsed} мин
        </span>
        <button
          className={`icon-button ${a.bookmarked ? "is-bookmarked" : ""}`}
          onClick={() => patch(q.id, { bookmarked: !a.bookmarked })}
          aria-label={a.bookmarked ? "Убрать из избранного" : "В избранное"}
        >
          <Icon name="Bookmark" size={21} />
        </button>
      </header>
      <div className="session-layout" ref={contentRef}>
        <div className="session-main">
          <div className="question-tags">
            <span style={{ color: topic.color }}>{topic.name}</span>
            <span>{q.level}</span>
            <span>
              {q.type === "code"
                ? "Практика · код"
                : q.type === "choice"
                  ? "Один правильный вариант"
                  : "Объясни своими словами"}
            </span>
            <span>~{q.minutes} мин</span>
          </div>
          <h1>{q.title}</h1>
          <p className="question-prompt">{q.prompt}</p>
          {q.examples && (
            <pre className="examples">
              <span>ПРИМЕР / УСЛОВИЯ</span>
              <code>{q.examples}</code>
            </pre>
          )}
          <div className="mobile-session-tabs">
            <button
              className={mobileTab === "answer" ? "active" : ""}
              onClick={() => setMobileTab("answer")}
            >
              Мой ответ
            </button>
            <button
              className={mobileTab === "reference" ? "active" : ""}
              onClick={() => setMobileTab("reference")}
            >
              Разбор{a.submittedAt ? "" : " · после ответа"}
            </button>
          </div>
          <div
            className={`answer-area ${mobileTab !== "answer" ? "mobile-hidden" : ""}`}
          >
            <div className="answer-label">
              <h3>{q.type === "code" ? "Твоё решение" : "Твой ответ"}</h3>
              <span>
                <Icon name="Check" size={13} />
                Черновик сохранён
                {hasChanges ? " · есть правки после ответа" : ""}
              </span>
            </div>
            {q.type === "choice" ? (
              <ChoiceAnswer
                question={q}
                answer={a}
                onSelect={(selectedOption) => patch(q.id, { selectedOption })}
              />
            ) : q.type === "code" ? (
              <>
                <div className="editor-topbar">
                  <span>
                    <span />
                    <span />
                    <span />
                  </span>
                  <small>
                    {q.language === "cpp"
                      ? "solution.cpp"
                      : q.language === "java"
                        ? "Solution.java"
                        : q.language === "sql"
                          ? "query.sql"
                          : q.language === "text"
                            ? "Dockerfile"
                            : `solution.${q.language === "typescript" ? "ts" : q.language === "jsx" ? "jsx" : "js"}`}
                  </small>
                  <span>Без запуска</span>
                </div>
                <Suspense
                  fallback={
                    <div className="editor-loading">Загружаем редактор…</div>
                  }
                >
                  <Editor
                    language={q.language}
                    value={a.code ?? q.starter ?? ""}
                    onChange={(code) => patch(q.id, { code })}
                  />
                </Suspense>
                <button
                  className="text-button notes-toggle"
                  onClick={() => setNotes(!notes)}
                >
                  <Icon name="MessageSquare" size={16} />
                  {notes || a.text
                    ? "Пояснение к решению"
                    : "Добавить пояснение"}
                </button>
                {(notes || a.text) && (
                  <textarea
                    className="answer-textarea short"
                    aria-label="Пояснение к решению"
                    placeholder="Как работает решение? Какова сложность?"
                    value={a.text || ""}
                    onChange={(e) => patch(q.id, { text: e.target.value })}
                  />
                )}
              </>
            ) : (
              <textarea
                className="answer-textarea"
                aria-label="Твой ответ"
                placeholder="Представь, что объясняешь это интервьюеру. Начни с главного, затем приведи пример…"
                value={a.text || ""}
                onChange={(e) => patch(q.id, { text: e.target.value })}
              />
            )}
            <div className="answer-bottom">
              <span>
                <Icon name="LockKeyhole" size={13} />
                {q.type === "choice"
                  ? "Проверка вариантов автоматическая"
                  : "Только для тебя · без автоматической оценки"}
              </span>
              <button className="button lime" onClick={submit}>
                <Icon name="Check" size={17} />
                {q.type === "choice"
                  ? a.submittedAt
                    ? "Проверить ещё раз"
                    : "Проверить ответ"
                  : a.submittedAt
                    ? "Обновить ответ"
                    : "Сохранить ответ"}
              </button>
            </div>
            {a.submittedAt && q.type !== "choice" && (
              <div className="self-grade">
                <h3>Насколько уверенно ответил?</h3>
                <p>Самооценка настраивает повторения. Её можно изменить.</p>
                <div>
                  {Object.entries(grades).map(([id, label]) => (
                    <button
                      key={id}
                      className={a.grade === id ? `selected ${id}` : id}
                      onClick={() => patch(q.id, gradePatch(id))}
                    >
                      <Icon
                        name={
                          id === "know"
                            ? "CheckCheck"
                            : id === "partial"
                              ? "CircleHelp"
                              : "RotateCcw"
                        }
                        size={17}
                      />
                      {label}
                      <small>
                        {id === "again"
                          ? "через 1 день"
                          : id === "partial"
                            ? "через 3 дня"
                            : "через 7 дней"}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {a.feedback && (
              <div className="feedback-box">
                <h3>
                  <Icon name="Sparkles" size={17} />
                  Проверка ответа
                </h3>
                <p>{a.feedback}</p>
              </div>
            )}
          </div>
        </div>
        <aside
          className={`reference-panel ${mobileTab !== "reference" ? "mobile-hidden" : ""}`}
        >
          <div className="reference-heading">
            <span className="path-icon purple">
              <Icon name="BookOpen" size={21} />
            </span>
            <div>
              <h3>Разбор вопроса</h3>
              <small>Сначала попробуй самостоятельно</small>
            </div>
          </div>
          {!a.submittedAt ? (
            <div className="reference-locked">
              <Icon name="LockKeyhole" size={30} />
              <h3>Сначала твоя версия</h3>
              <p>
                Сохрани ответ — затем откроются ориентир, решение и чек-лист для
                самопроверки.
              </p>
            </div>
          ) : !reference ? (
            <div className="reference-locked">
              <Icon name="Eye" size={30} />
              <h3>Сверим рассуждения?</h3>
              <p>
                Просмотр будет отмечен. Это нормально: главное — разобраться.
              </p>
              <button
                className="button secondary"
                onClick={() => {
                  setReference(true);
                  patch(q.id, { referenceViewed: true });
                }}
              >
                Открыть разбор
              </button>
            </div>
          ) : (
            <>
              <div className="reference-notice">
                <Icon name="Info" size={15} />
                Один из корректных подходов
              </div>
              <p className="reference-answer">{q.answer}</p>
              {q.solution && (
                <pre className="solution-code">
                  <code>{q.solution}</code>
                </pre>
              )}
              <h4 className="checklist-title">Проверь свой ответ</h4>
              {q.checklist.map((text, i) => (
                <label key={text} className="checklist-item">
                  <input
                    type="checkbox"
                    checked={Boolean(a[`check${i}`])}
                    onChange={(e) =>
                      patch(q.id, { [`check${i}`]: e.target.checked })
                    }
                  />
                  <span>{text}</span>
                </label>
              ))}
              <div className="info-box">
                <Icon name="Lightbulb" size={18} />
                <p>
                  Не обязательно повторять формулировку. Важно объяснить идею,
                  границы и пример применения.
                </p>
              </div>
            </>
          )}
        </aside>
      </div>
      <footer className="session-footer">
        <button
          className="button secondary"
          aria-label="Предыдущий"
          disabled={session.index === 0}
          onClick={() => move(session.index - 1)}
        >
          <Icon name="ChevronLeft" size={17} />
          <span>Предыдущий</span>
        </button>
        <button className="skip-button" onClick={skip}>
          Пропустить, вернусь позже
          <Icon name="CornerDownRight" size={16} />
        </button>
        <button className="button secondary" onClick={next}>
          {session.index === session.ids.length - 1 ? "Завершить" : "Следующий"}
          <Icon name="ChevronRight" size={17} />
        </button>
      </footer>
    </div>
  );
}

// Device connection is passed in the URL fragment (never to the hosting server).
// The user explicitly opens this personal link; remove the fragment immediately.
if (location.hash.startsWith("#connect=")) {
  const payload = location.hash.slice(9);
  history.replaceState(null, "", location.pathname + location.search);
  try {
    const data = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)),
      ),
    );
    saveConfig(data);
    sync().catch(() => {});
  } catch {
    /* settings screen can repair an invalid link */
  }
}
createRoot(document.getElementById("root")).render(<App />);
