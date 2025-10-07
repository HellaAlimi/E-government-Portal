import express from 'express';



const router = express.Router();

// Simple test route
router.get('/', (req, res) => {
  res.send('Hello! This is a test message.');
});

export default router;




    

    