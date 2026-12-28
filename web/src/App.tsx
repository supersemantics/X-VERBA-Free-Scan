import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Examples from './pages/Examples';
import Frameworks from './pages/Frameworks';
import GetInvolved from './pages/GetInvolved';
import Landing from './pages/Landing';
import Results from './pages/Results';
import ScanProgress from './pages/ScanProgress';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/examples" element={<Examples />} />
        <Route path="/frameworks" element={<Frameworks />} />
        <Route path="/get-involved" element={<GetInvolved />} />
        <Route path="/scanning" element={<ScanProgress />} />
        <Route path="/results/:scanId" element={<Results />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
