import express from 'express';
import pool from '../../config/db.js';
import { requireRole } from '../../middleware/rbac.js';

const router = express.Router();

router.get('/', requireRole('admin'), async (req, res) => {
  try {
    const usersCount = await pool.query('SELECT COUNT(*) FROM users');
    const servicesCount = await pool.query('SELECT COUNT(*) FROM services');
    const requestsCount = await pool.query('SELECT COUNT(*) FROM requests');
    const revenue = await pool.query(
      "SELECT COALESCE(SUM(fee_amount),0) as total FROM requests WHERE payment_status='paid'"
    );

    res.render('admin/dashboard', {
      user: req.session.user,
      stats: {
        users: usersCount.rows[0].count,
        services: servicesCount.rows[0].count,
        requests: requestsCount.rows[0].count,
        revenue: revenue.rows[0].total
      }
    });
  } catch (err) {
    console.error('Admin dashboard render error:', err);
    res.status(500).send('Internal Server Error');
  }
});


// Dashboard Home 
// router.get('/', requireRole('admin'), async (req, res) => {
//   try {
//     const usersCount = await pool.query('SELECT COUNT(*) FROM users');
//     const servicesCount = await pool.query('SELECT COUNT(*) FROM services');
//     const requestsCount = await pool.query('SELECT COUNT(*) FROM requests');
//     const revenue = await pool.query(
//       "SELECT COALESCE(SUM(fee_amount),0) as total FROM requests WHERE payment_status='paid'"
//     );

//     res.render('admin/dashboard', {
//       user: req.session.user,
//       stats: {
//         users: usersCount.rows[0].count,
//         services: servicesCount.rows[0].count,
//         requests: requestsCount.rows[0].count,
//         revenue: revenue.rows[0].total
//       }
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).send('Internal Server Error');
//   }
// });

// Manage Users 
router.get('/users', requireRole('admin'), async (req, res) => {
  const users = await pool.query('SELECT id, full_name, email, role FROM users ORDER BY created_at DESC');
  res.render('admin/users', { user: req.session.user, users: users.rows });
});



// Update User
router.post("/users/update/:id", requireRole("admin"), async (req, res) => {
  const { id } = req.params;
  const { full_name, email, role } = req.body;
  try {
    await pool.query(
      "UPDATE users SET full_name=$1, email=$2, role=$3 WHERE id=$4",
      [full_name, email, role, id]
    );
    res.redirect("/dashboard/admin/users");
  } catch (err) {
    console.error("Error updating user:", err);
    res.status(500).send("Internal Server Error");
  }
});

// // Add, edit, delete users
// router.post('/users/create', requireRole('admin'), async (req, res) => {
//   const { full_name, email, role, password } = req.body;
//   if (!full_name || !email || !role || !password) return res.status(400).send('Missing fields');

//   const hashed = await bcrypt.hash(password, 10);
//   await pool.query(
//     'INSERT INTO users (full_name,email,role,password_hash) VALUES ($1,$2,$3,$4)',
//     [full_name, email, role, hashed]
//   );
//   res.redirect('/dashboard/admin/users');
// });

// router.post('/users/delete/:id', requireRole('admin'), async (req, res) => {
//   const { id } = req.params;
//   await pool.query('DELETE FROM users WHERE id=$1', [id]);
//   res.redirect('/dashboard/admin/users');
// });


router.post('/users/delete/:id', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM users WHERE id=$1', [id]);
    res.redirect('/dashboard/admin/users');
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).send('Internal Server Error');
  }
});
// Manage Departments 
// router.get('/departments', requireRole('admin'), async (req, res) => {
//   const departments = await pool.query('SELECT * FROM departments ORDER BY name');
//   res.render('admin/departments', { user: req.session.user, departments: departments.rows });
// });

// // Add, edit, delete departments
// router.post('/departments/create', requireRole('admin'), async (req, res) => {
//   const { name } = req.body;
//   await pool.query('INSERT INTO departments (name) VALUES ($1)', [name]);
//   res.redirect('/dashboard/admin/departments');
// });

// router.post('/departments/delete/:id', requireRole('admin'), async (req, res) => {
//   const { id } = req.params;
//   await pool.query('DELETE FROM departments WHERE id=$1', [id]);
//   res.redirect('/dashboard/admin/departments');
//});

// Manage Services 
router.get('/services', requireRole('admin'), async (req, res) => {
  const services = await pool.query(
    'SELECT s.id, s.name, s.fee, d.name AS department FROM services s JOIN departments d ON s.department_id=d.id'
  );
  const departments = await pool.query('SELECT * FROM departments ORDER BY name');
  res.render('admin/services', { user: req.session.user, services: services.rows, departments: departments.rows });
});

// Add, edit, delete services
router.post('/services/create', requireRole('admin'), async (req, res) => {
  const { name, fee, department_id } = req.body;
  await pool.query('INSERT INTO services (name, fee, department_id) VALUES ($1,$2,$3)', [name, fee, department_id]);
  res.redirect('/dashboard/admin/services');
});

router.post('/services/delete/:id', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  await pool.query('DELETE FROM services WHERE id=$1', [id]);
  res.redirect('/dashboard/admin/services');
});



//  Reports 
router.get('/reports', requireRole('admin'), async (req, res) => {
  try {
    // Requests per department
    const deptStats = await pool.query(`
      SELECT d.name AS department, COUNT(r.id) AS total_requests
      FROM departments d
      LEFT JOIN services s ON s.department_id = d.id
      LEFT JOIN requests r ON r.service_id = s.id
      GROUP BY d.name
      ORDER BY d.name
    `);

    // Approved vs Rejected
    const statusStats = await pool.query(`
      SELECT status, COUNT(*) 
      FROM requests 
      GROUP BY status
    `);

    // Total revenue
    const revenue = await pool.query(`
      SELECT COALESCE(SUM(fee_amount),0) AS total
      FROM requests
      WHERE payment_status = 'paid'
    `);

    res.render('admin/reports', {
      user: req.session.user,
      deptStats: deptStats.rows,
      statusStats: statusStats.rows,
      revenue: revenue.rows[0].total
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error generating reports');
  }
});


// Reports Search 
router.get('/reports/search', requireRole('admin'), async (req, res) => {
  try {
    const { name, requestId, status, serviceType, date } = req.query;

    let query = `
      SELECT r.id AS request_id, u.full_name AS name, s.name AS service_type, 
             r.status, r.created_at AS date
      FROM requests r
      JOIN users u ON r.user_id = u.id
      JOIN services s ON r.service_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let count = 1;

    if (name) {
      query += ` AND u.full_name ILIKE $${count++}`;
      params.push(`%${name}%`);
    }
    if (requestId) {
      query += ` AND r.id::text ILIKE $${count++}`;
      params.push(`%${requestId}%`);
    }
    if (status) {
      query += ` AND r.status = $${count++}`;
      params.push(status);
    }
    if (serviceType) {
      query += ` AND s.name ILIKE $${count++}`;
      params.push(`%${serviceType}%`);
    }
    if (date) {
      query += ` AND DATE(r.created_at) = $${count++}`;
      params.push(date);
    }

    query += ' ORDER BY r.created_at DESC';

    const results = await pool.query(query, params);

    // Stats for charts
    const deptStats = await pool.query(`
      SELECT d.name AS department, COUNT(r.id) AS total_requests
      FROM departments d
      LEFT JOIN services s ON s.department_id = d.id
      LEFT JOIN requests r ON r.service_id = s.id
      GROUP BY d.name
      ORDER BY d.name
    `);

    const statusStats = await pool.query(`
      SELECT status, COUNT(*) 
      FROM requests 
      GROUP BY status
    `);

    const revenue = await pool.query(`
      SELECT COALESCE(SUM(fee_amount),0) AS total
      FROM requests
      WHERE payment_status = 'paid'
    `);

    res.render('admin/reports', {
      user: req.session.user,
      deptStats: deptStats.rows,
      statusStats: statusStats.rows,
      revenue: revenue.rows[0].total,
      requests: results.rows // search results
    });
  } catch (err) {
    console.error('Error searching reports:', err);
    res.status(500).send('Error performing search');
  }
});


export default router;
