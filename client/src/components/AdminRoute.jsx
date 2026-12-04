import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Only logged-in librarians get through. This is a convenience for the UI:
// the API enforces the same rule on every admin request.
export default function AdminRoute({ children }) {
  const { token, user } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== 'LIBRARIAN') {
    return (
      <div className="state-box">
        <h2>Librarians only</h2>
        <p>You do not have access to this page.</p>
        <Link to="/">Back to the catalog</Link>
      </div>
    );
  }

  return children;
}
