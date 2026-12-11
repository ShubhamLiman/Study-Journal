import { useRoute } from './router.js';
import ProblemList from './pages/ProblemList.jsx';
import ProblemPage from './pages/ProblemPage.jsx';

export default function App() {
  const route = useRoute();
  return route.name === 'problem' ? <ProblemPage key={route.slug} slug={route.slug} /> : <ProblemList />;
}
