import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import UploadEncrypt from './pages/UploadEncrypt';
import MySecureFiles from './pages/MySecureFiles';
import DecryptionCenter from './pages/DecryptionCenter';
import ActivityHistory from './pages/ActivityHistory';
import SecurityOverview from './pages/SecurityOverview';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="upload" element={<UploadEncrypt />} />
          <Route path="files" element={<MySecureFiles />} />
          <Route path="decrypt" element={<DecryptionCenter />} />
          <Route path="activities" element={<ActivityHistory />} />
          <Route path="security" element={<SecurityOverview />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
