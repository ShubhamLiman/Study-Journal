import { useRoute } from './router.js';
import ProblemList from './pages/ProblemList.jsx';
import ProblemPage from './pages/ProblemPage.jsx';
import TopBar from './components/TopBar.jsx';

export default function App() {
  const route = useRoute();
  return (
    <>
      <TopBar />
      {route.name === 'problem' ? <ProblemPage key={route.slug} slug={route.slug} /> : <ProblemList />}
    </>
  );
}
