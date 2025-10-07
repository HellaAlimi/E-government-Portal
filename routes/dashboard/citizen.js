import express from 'express';
import pool from '../../config/db.js';
import { isAuthenticated, ensureRole, requireRole } from '../../middleware/rbac.js';
import multer from 'multer';
import path from 'path';



const router = express.Router();



// upload document part---
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'public/uploads/'); // folder to save uploaded files
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname); // unique filename
  }
});
const upload = multer({ storage });



// GET Apply for Service form

// router.get('/apply', requireRole('citizen'), async (req, res) => {
//   try {
//     const servicesRes = await pool.query('SELECT id, name, fee  FROM services ORDER BY name');
//     const services = servicesRes.rows;

//     res.render('citizen/apply', { 
//       user: req.session.user, 
//       services, 
//       error: req.flash('error'), 
//       success: req.flash('success') 
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).send('Internal Server Error');
//   }
// });



//GET Apply form
router.get('/apply', requireRole('citizen'), async (req, res) => {
  try {
    const servicesRes = await pool.query(
      'SELECT id, name, fee FROM services ORDER BY name'
    );
    const services = servicesRes.rows;

    res.render('citizen/apply', {
      user: req.session.user,
      services,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});
// //Handel form
// // POST: Handle form submission with simulated payment
// // POST: Handle Apply for Service
// router.post(
//   '/apply',
//   requireRole('citizen'),
//   upload.array('documents', 5),
//   async (req, res) => {
//     try {
//       const { service_id, fee_amount, payment_status } = req.body;

//       // Validate service
//       const serviceRes = await pool.query('SELECT fee FROM services WHERE id=$1', [service_id]);
//       if (serviceRes.rows.length === 0) {
//         req.flash('error', 'Selected service not found');
//         return res.redirect('/dashboard/citizen/apply');
//       }

//       const serviceFee = parseFloat(serviceRes.rows[0].fee || 0);
//       const amount = parseFloat(fee_amount || 0);
//       let finalPaymentStatus = payment_status || 'pending';

//       // Payment check
//       if (serviceFee > 0) {
//         if (finalPaymentStatus === 'paid' && amount === serviceFee) {
//           finalPaymentStatus = 'paid';
//         } else {
//           finalPaymentStatus = 'failed';
//           req.flash('error', `Payment failed! Amount must be ${serviceFee.toFixed(2)} AF`);
//           return res.redirect('/dashboard/citizen/apply');
//         }
//       } else {
//         finalPaymentStatus = 'not_required';
//       }

//       // Insert into requests table
//       const insertReq = await pool.query(
//         `INSERT INTO requests (user_id, service_id, status, fee_amount, payment_status)
//          VALUES ($1, $2, 'submitted', $3, $4) RETURNING id`,
//         [req.session.user.id, service_id, serviceFee, finalPaymentStatus]
//       );

//       const requestId = insertReq.rows[0].id;

//       // Save uploaded documents
//       if (req.files && req.files.length > 0) {
//         for (const file of req.files) {
//           await pool.query(
//             `INSERT INTO documents (request_id, filename, filepath, mimetype, size, uploaded_by)
//              VALUES ($1, $2, $3, $4, $5, $6)`,
//             [requestId, file.originalname, file.filename, file.mimetype, file.size, req.session.user.id]
//           );
//         }
//       }

//       req.flash('success', 'Service request submitted successfully!');
//       res.redirect('/dashboard/citizen');
//     } catch (err) {
//       console.error('Error in /apply:', err);
//       req.flash('error', 'Failed to submit request');
//       res.redirect('/dashboard/citizen/apply');
//     }
//   }
// );



// POST: Handle Apply for Service
router.post(
  '/apply',
  requireRole('citizen'),
  upload.array('documents', 5),
  async (req, res) => {
    try {
      const { service_id, fee_amount, payment_status } = req.body;

      // Validate service
      const serviceRes = await pool.query('SELECT fee FROM services WHERE id=$1', [service_id]);
      if (serviceRes.rows.length === 0) {
        req.flash('error', 'Selected service not found');
        return res.redirect('/dashboard/citizen/apply');
      }

      const serviceFee = parseFloat(serviceRes.rows[0].fee || 0);
      const amount = parseFloat(fee_amount || 0);
      let finalPaymentStatus = payment_status || 'pending';

      // Payment check
      if (serviceFee > 0) {
        if (finalPaymentStatus === 'paid' && amount === serviceFee) {
          finalPaymentStatus = 'paid';
        } else {
          finalPaymentStatus = 'failed';
          req.flash('error', `Payment failed! Amount must be ${serviceFee.toFixed(2)} AF`);
          return res.redirect('/dashboard/citizen/apply');
        }
      } else {
        finalPaymentStatus = 'not_required';
      }

      // Find an officer (any available one)
      const officerRes = await pool.query(
        `SELECT id FROM users WHERE role = 'officer' LIMIT 1`
      );

      const assignedOfficerId = officerRes.rows.length > 0 ? officerRes.rows[0].id : null;

      // Insert into requests table with assigned officer
      const insertReq = await pool.query(
        `INSERT INTO requests (user_id, service_id, status, fee_amount, payment_status, assigned_officer_id)
         VALUES ($1, $2, 'submitted', $3, $4, $5) RETURNING id`,
        [req.session.user.id, service_id, serviceFee, finalPaymentStatus, assignedOfficerId]
      );

      const requestId = insertReq.rows[0].id;

      // Save uploaded documents
      if (req.files && req.files.length > 0) {
        for (const file of req.files) {
          await pool.query(
            `INSERT INTO documents (request_id, filename, filepath, mimetype, size, uploaded_by)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [requestId, file.originalname, file.filename, file.mimetype, file.size, req.session.user.id]
          );
        }
      }

      req.flash('success', 'Service request submitted successfully!');
      res.redirect('/dashboard/citizen');
    } catch (err) {
      console.error('Error in /apply:', err);
      req.flash('error', 'Failed to submit request');
      res.redirect('/dashboard/citizen/apply');
    }
  }
);



// Citizen Dashboard
router.get('/', requireRole('citizen'), async (req, res) => {
  try {
    // Get user profile
    const userRes = await pool.query(
      'SELECT full_name, email, national_id, dob, phone FROM users WHERE id=$1',
      [req.session.user.id]
    );
    const userProfile = userRes.rows[0];

    // Get user requests
    const requestsRes = await pool.query(
  `SELECT r.id, r.status, r.created_at, r.fee_amount, r.payment_status, s.name AS service_name
   FROM requests r
   JOIN services s ON r.service_id = s.id
   WHERE r.user_id=$1
   ORDER BY r.created_at DESC`,
  [req.session.user.id]
);

    const requests = requestsRes.rows;

    res.render('citizen/dashboard', {
      user: req.session.user,
      profile: userProfile,
      requests
    });

  } catch (err) {
    console.error('Error loading citizen dashboard:', err);
    res.status(500).send('Internal Server Error');
  }
});

// Show Profile Page part
router.get('/profile', requireRole('citizen'), async (req, res) => {
  try {
    const userRes = await pool.query(
      'SELECT full_name, email, national_id, dob, phone FROM users WHERE id=$1',
      [req.session.user.id]
    );
    const userProfile = userRes.rows[0];

    res.render('citizen/profile', {
      user: req.session.user,
      profile: userProfile,
      message: req.flash('message')
    });
  } catch (err) {
    console.error('Error loading profile:', err);
    res.status(500).send('Internal Server Error');
  }
});

// Update Profile
router.post('/profile', requireRole('citizen'), async (req, res) => {
  const { full_name, email, national_id, dob, phone } = req.body;

  try {
    await pool.query(
      `UPDATE users 
       SET full_name=$1, email=$2, national_id=$3, dob=$4, phone=$5
       WHERE id=$6`,
      [full_name, email, national_id, dob, phone, req.session.user.id]
    );

    req.flash('message', 'Profile updated successfully!');
    res.redirect('/dashboard/citizen/profile');
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).send('Internal Server Error');
  }
});


export default router;

    

    