import { useRoute } from './router.js';
import ProblemList from './pages/ProblemList.jsx';
import ProblemPage from './pages/ProblemPage.jsx';
import ConceptList from './pages/ConceptList.jsx';
import ConceptPage from './pages/ConceptPage.jsx';
import TopBar from './components/TopBar.jsx';

export default function App() {
  const { name, section, slug } = useRoute();
  const concepts = section === 'concepts';
  return (
    <>
      <TopBar section={section} isList={name === 'list'} />
      {name === 'list'
        ? (concepts ? <ConceptList /> : <ProblemList />)
        : (concepts ? <ConceptPage key={slug} slug={slug} /> : <ProblemPage key={slug} slug={slug} />)}
    </>
  );
}
