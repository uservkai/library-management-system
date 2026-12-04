import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function Navbar() {
  const { count } = useReadingList();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="nav-inner">
        <Link to="/" className="nav-brand">
          Library Catalog
        </Link>

        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end>
            Catalog
          </NavLink>
          <NavLink to="/book-space">Book a space</NavLink>
          <NavLink to="/reading-list">
            Reading list <span className="count-badge">{count}</span>
          </NavLink>

          {user && <NavLink to="/my-activity">My activity</NavLink>}

          {user?.role === 'LIBRARIAN' && (
            <>
              <NavLink to="/admin/borrow-requests">Manage requests</NavLink>
              <NavLink to="/admin/bookings">Manage bookings</NavLink>
            </>
          )}

          {user ? (
            <>
              <span className="nav-user">{user.email}</span>
              <button type="button" className="button button-secondary" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
