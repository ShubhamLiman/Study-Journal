import { useRoute } from './router.js';
import HomePage from './pages/HomePage.jsx';
import ProblemList from './pages/ProblemList.jsx';
import ProblemPage from './pages/ProblemPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import CoursePage from './pages/CoursePage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import TopBar from './components/TopBar.jsx';

function Page({ name, course, slug, tab, topic }) {
  if (name === 'home') return <HomePage />;
  if (name === 'progress') return <ProgressPage tab={tab} />;
  if (name === 'notes') return <NotesPage tab={tab} topicId={topic} />;
  // the keys keep a page from switching course while it stays mounted
  if (course) return name === 'list' ? <CoursePage key={course} course={course} /> : <LessonPage key={`${course}/${slug}`} course={course} slug={slug} />;
  return name === 'list' ? <ProblemList /> : <ProblemPage key={slug} slug={slug} />;
}

export default function App() {
  const route = useRoute();
  return (
    <>
      {/* the list of problems is inside the DSA part, whose link leads to the DSA course */}
      <TopBar section={route.section} isList={route.name !== 'page' && !(route.section === 'problems' && !route.course)} />
      <Page {...route} />
    </>
  );
}
