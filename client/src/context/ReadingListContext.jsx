import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

// Guests and logged-in users each get their own saved list.
const GUEST_KEY = 'readingList:guest';
const accountKey = (userId) => `readingList:user:${userId}`;

function readList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return []; // corrupted JSON or storage blocked
  }
}

function mergeLists(primary, extra) {
  const ids = new Set(primary.map((b) => b.id));
  return [...primary, ...extra.filter((b) => !ids.has(b.id))];
}

// Stretch: when a user is logged in, their saved list also absorbs the guest list.
function loadInitial(key) {
  if (key === GUEST_KEY) return readList(GUEST_KEY);
  return mergeLists(readList(key), readList(GUEST_KEY));
}

// Keep only what the list needs, not the whole API response
function toListItem(book) {
  return { id: book.id, title: book.title, author: book.author, genre: book.genre?.name ?? null };
}

function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK':
      if (state.some((b) => b.id === action.book.id)) return state; // no duplicates
      return [...state, action.book];
    case 'REMOVE_BOOK':
      return state.filter((b) => b.id !== action.id);
    case 'CLEAR_LIST':
      return [];
    case 'LOAD': // swap in another saved list (used on login/logout)
      return action.books;
    default:
      return state;
  }
}

const ReadingListContext = createContext(null);

export function ReadingListProvider({ children }) {
  const { user } = useAuth();
  const storageKey = user ? accountKey(user.id) : GUEST_KEY;

  // Restore from localStorage on first load
  const [books, dispatch] = useReducer(readingListReducer, storageKey, loadInitial);
  const [activeKey, setActiveKey] = useState(storageKey);

  // The user logged in or out: load that user's list (merging the guest list on login).
  // Updating state during render is the documented way to react to a changed value.
  if (activeKey !== storageKey) {
    setActiveKey(storageKey);
    dispatch({ type: 'LOAD', books: loadInitial(storageKey) });
  }

  // Persist every change
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(books));
  }, [storageKey, books]);

  // After the guest list has been merged into an account, the guest copy is no longer needed
  useEffect(() => {
    if (storageKey !== GUEST_KEY) localStorage.removeItem(GUEST_KEY);
  }, [storageKey]);

  const value = useMemo(
    () => ({
      books,
      count: books.length,
      hasBook: (id) => books.some((b) => b.id === id),
      addBook: (book) => dispatch({ type: 'ADD_BOOK', book: toListItem(book) }),
      removeBook: (id) => dispatch({ type: 'REMOVE_BOOK', id }),
      clearList: () => dispatch({ type: 'CLEAR_LIST' }),
    }),
    [books],
  );

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) throw new Error('useReadingList must be used inside <ReadingListProvider>');
  return context;
}
