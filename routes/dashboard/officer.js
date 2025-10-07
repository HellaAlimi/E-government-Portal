import express from 'express';
import pool from '../../config/db.js';
import { requireRole } from '../../middleware/rbac.js';

const router = express.Router();

// Officer Dashboard 
router.get("/", requireRole("officer"), async (req, res) => {

  try {
    const officer = req.session.user; // get officer data from session

    // Redirect if not logged in or wrong role
    if (!officer || officer.role !== "officer") {
      return res.redirect("/login");
    }

    // Fetch requests assigned to this officer
    const result = await pool.query(`
      SELECT r.*, 
             u.full_name AS citizen_name, 
             s.name AS service_name
      FROM requests r
      JOIN users u ON r.user_id = u.id
      JOIN services s ON r.service_id = s.id
      WHERE r.assigned_officer_id = $1
      ORDER BY r.created_at DESC
    `, [officer.id]);

    const requests = result.rows;

    // Pass both officer and requests to the template
    res.render("officer/dashboard", { officer, requests });
  } catch (err) {
    console.error("Error loading officer dashboard:", err);
    res.status(500).send("Server Error");
  }
});

// Assigned Requests
router.get('/requests', requireRole('officer'), async (req, res) => {
  try {
    const requests = await pool.query(`
      SELECT r.id, r.status, r.fee_amount, r.payment_status, r.created_at,
      u.full_name AS user_name,
     s.name AS service_name
      FROM requests r
      JOIN users u ON r.user_id = u.id
      JOIN services s ON r.service_id = s.id
      WHERE r.assigned_officer_id = $1
      ORDER BY r.created_at DESC
    `, [req.session.user.id]);

    res.render('officer/requests', {
      user: req.session.user,
      requests: requests.rows
    });
  } catch (err) {
    console.error('Error fetching assigned requests:', err);
    res.status(500).send('Internal Server Error');
  }
});

// Approve Request
router.post('/requests/approve/:id', requireRole('officer'), async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query(
      `UPDATE requests
       SET status='approved', updated_at=NOW()
       WHERE id=$1 AND assigned_officer_id=$2`,
      [id, req.session.user.id]
    );
    res.redirect('/dashboard/officer/requests');
  } catch (err) {
    console.error('Error approving request:', err);
    res.status(500).send('Internal Server Error');
  }
});

//  Reject Request 
router.post('/requests/reject/:id', requireRole('officer'), async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query(
      `UPDATE requests
       SET status='rejected', updated_at=NOW()
       WHERE id=$1 AND assigned_officer_id=$2`,
      [id, req.session.user.id]
    );
    res.redirect('/dashboard/officer/requests');
  } catch (err) {
    console.error('Error rejecting request:', err);
    res.status(500).send('Internal Server Error');
  }
});

// Officer Profile 
router.get('/profile', requireRole('officer'), async (req, res) => {
  try {
    const user = await pool.query(
      'SELECT id, full_name, email, phone, department_id, role FROM users WHERE id=$1',
      [req.session.user.id]
    );

    res.render('officer/profile', {
      user: user.rows[0]
    });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).send('Internal Server Error');
  }
});

// Edit Profile 
// router.post('/profile/edit', requireRole('officer'), async (req, res) => {
//   const { full_name, email, phone } = req.body;
//   try {
//     await pool.query(
//       'UPDATE users SET full_name=$1, email=$2, phone=$3 WHERE id=$4',
//       [full_name, email, phone, req.session.user.id]
//     );
//     res.redirect('/dashboard/officer/profile');
//   } catch (err) {
//     console.error('Error updating profile:', err);
//     res.status(500).send('Internal Server Error');
//   }
// });

export default router;
