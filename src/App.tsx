import { useEffect, useState } from 'react';
import ClientView from './components/ClientView';
import Editor from './components/Editor';
import './styles.css';

const VIEW_PREFIX = '#/view/';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (hash.startsWith(VIEW_PREFIX)) return <ClientView encoded={hash.slice(VIEW_PREFIX.length)} />;
  return <Editor />;
}
