import { useRoute } from './router.js';
import HomePage from './pages/HomePage.jsx';
import ProblemList from './pages/ProblemList.jsx';
import ProblemPage from './pages/ProblemPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import NotesPage from './pages/NotesPage.jsx';
import CoursePage from './pages/CoursePage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import TopBar from './components/TopBar.jsx';

function Page({ name, section, slug, tab, topic }) {
  if (name === 'home') return <HomePage />;
  if (name === 'progress') return <ProgressPage tab={tab} />;
  if (name === 'notes') return <NotesPage tab={tab} topicId={topic} />;
  if (section === 'learn') return name === 'list' ? <CoursePage /> : <LessonPage key={slug} slug={slug} />;
  return name === 'list' ? <ProblemList /> : <ProblemPage key={slug} slug={slug} />;
}

export default function App() {
  const route = useRoute();
  return (
    <>
      <TopBar section={route.section} isList={route.name !== 'page'} />
      <Page {...route} />
    </>
  );
}
