import express from 'express';
import session from 'express-session';
import flash from 'connect-flash';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

import authRoutes from './routes/auth.js';
import citizenRoutes from './routes/dashboard/citizen.js'
import adminRouter from './routes/dashboard/admin.js';  // adjust path if needed
import officerRouter from './routes/dashboard/officer.js';
import { isAuthenticated, ensureRole, ensureAdmin } from './middleware/rbac.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecretkey',
  resave: false,
  saveUninitialized: true
}));
app.use(flash());

// Views & static
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));


// Routes
app.use('/', authRoutes);
// Citizen Dashboard routes
app.use('/dashboard/citizen', citizenRoutes);
// after your other app.use
app.use('/dashboard/admin', adminRouter);
app.use('/dashboard/officer', officerRouter);





// Role-based dashboards
// app.get('/dashboard/citizen', isAuthenticated, ensureRole(['citizen']), (req, res) => {
//   res.send(`<h1>Citizen Dashboard</h1><p>Welcome ${req.session.user.name}</p><a href="/logout">Logout</a>`);
// });

// app.get('/dashboard/officer', isAuthenticated, ensureRole(['officer','admin']), (req, res) => {
//   res.send(`<h1>Officer Dashboard</h1><p>Welcome ${req.session.user.name}</p><a href="/logout">Logout</a>`);
// });

// app.get('/dashboard/depthead', isAuthenticated, ensureRole(['dept_head','admin']), (req, res) => {
//   res.send(`<h1>Department Head Dashboard</h1><p>Welcome ${req.session.user.name}</p><a href="/logout">Logout</a>`);
// });

// app.get('/dashboard/admin', isAuthenticated, ensureAdmin, (req, res) => {
//   res.send(`<h1>Admin Dashboard</h1><p>Welcome ${req.session.user.name}</p><a href="/logout">Logout</a>`);
// });





app.listen(3000, () => console.log('Server running at http://localhost:3000'));
