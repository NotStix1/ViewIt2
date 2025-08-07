import * as React from 'react';
import { createBrowserRouter, Outlet } from 'react-router-dom';
import { Layout } from '../components/layout/Layout';
import { Home } from '../pages/Home';
import { Live } from '../pages/Live';
import { Movies } from '../pages/Movies';
import { Series } from '../pages/Series';
import { Profiles } from '../pages/Profiles';
import { Login } from '../pages/auth/Login';
import { Register } from '../pages/auth/Register';
import { PrivateRoute } from '../lib/routeGuards';

// Stage 1 routes: wire IPTV accounts and detail page placeholders (pages to be added in later stages)
const LiveDetail = React.lazy(() => import('../pages/live/LiveDetail').then(m => ({ default: m.LiveDetail })));
const MovieDetail = React.lazy(() => import('../pages/movies/MovieDetail').then(m => ({ default: m.MovieDetail })));
const SeriesDetail = React.lazy(() => import('../pages/series/SeriesDetail').then(m => ({ default: m.SeriesDetail })));
const Search = React.lazy(() => import('../pages/Search'));

function Root() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Root />,
    children: [
      { index: true, element: <Home /> },
      { path: 'live', element: <Live /> },
      { path: 'movies', element: <Movies /> },
      { path: 'series', element: <Series /> },
      { path: 'profiles', element: <PrivateRoute><Profiles /></PrivateRoute> },

      // IPTV feature routes (guarded)
      { path: 'live/:id', element: <PrivateRoute><React.Suspense fallback={<div /> }><LiveDetail /></React.Suspense></PrivateRoute> },
      { path: 'movies/:id', element: <PrivateRoute><React.Suspense fallback={<div /> }><MovieDetail /></React.Suspense></PrivateRoute> },
      { path: 'series/:id', element: <PrivateRoute><React.Suspense fallback={<div /> }><SeriesDetail /></React.Suspense></PrivateRoute> },

      // Discover + Search
      { path: 'search', element: <PrivateRoute><React.Suspense fallback={<div /> }><Search /></React.Suspense></PrivateRoute> }
    ]
  },
  { path: '/auth/login', element: <Login /> },
  { path: '/auth/register', element: <Register /> }
]);