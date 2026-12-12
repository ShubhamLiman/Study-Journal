import { useRoute } from './router.js';
import Home from './pages/Home.jsx';
import ProblemPage from './pages/ProblemPage.jsx';
import ConceptPage from './pages/ConceptPage.jsx';
import TopBar from './components/TopBar.jsx';

export default function App() {
  const route = useRoute();
  return (
    <>
      <TopBar />
      {route.name === 'problem' ? <ProblemPage key={route.slug} slug={route.slug} />
        : route.name === 'concept' ? <ConceptPage key={route.slug} slug={route.slug} />
        : <Home />}
    </>
  );
}
