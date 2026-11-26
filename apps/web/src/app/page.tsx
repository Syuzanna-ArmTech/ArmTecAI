import { Header, Footer } from '../components/Header';
import { Home } from '../components/Home';
export default function Page() {
  return (
    <>
      <Header />
      <main id="main">
        <Home />
      </main>
      <Footer />
    </>
  );
}
