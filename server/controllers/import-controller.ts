import { Request, Response } from 'express';
import { parseXMLShifts } from '../utils/xml-parser';
import { parseExcelShifts } from '../utils/excel-parser';
import path from 'path';
import { storage } from '../storage';
import { InsertShift } from '@shared/schema';

/**
 * Handle file upload and import shifts from XML or Excel files
 * @param req The Express request object
 * @param res The Express response object
 */
export async function importShifts(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please select a file to import.' });
    }

    if (!req.session.userId) {
      console.log('File upload auth failure:', {
        sessionId: req.session.id,
        hasSession: !!req.session,
        cookies: req.headers.cookie ? 'present' : 'missing',
        userAgent: req.headers['user-agent']
      });
      return res.status(401).json({ 
        error: 'Authentication required. Please log in and try again.',
        code: 'AUTH_REQUIRED'
      });
    }
    
    console.log(`Processing file upload: ${req.file.originalname} (${req.file.size} bytes)`);
    
    let shifts: InsertShift[] = [];
    const fileExtension = path.extname(req.file.originalname).toLowerCase();
    
    // Parse shifts from Excel file - only support Excel formats as requested
    if (fileExtension === '.xlsx' || fileExtension === '.xls') {
      console.log(`Parsing Excel file: ${req.file.originalname}`);
      shifts = parseExcelShifts(req.file.buffer);
      console.log(`Extracted ${shifts.length} shifts from Excel file`);
    } else {
      console.log(`Rejecting unsupported file format: ${fileExtension}`);
      return res.status(400).json({ 
        error: 'Unsupported file format. Please upload a valid Excel file (.xlsx or .xls) exported from your scheduling system.' 
      });
    }
    
    if (shifts.length === 0) {
      console.log(`No valid shifts found in uploaded file: ${req.file.originalname}`);
      return res.status(400).json({ 
        error: 'No valid shifts found in the uploaded file. Please check that your Excel file has Date and Shift columns with valid data.' 
      });
    }
    
    // Associate shifts with the current user
    const shiftsWithUserId = shifts.map(shift => ({
      ...shift,
      userId: req.session.userId!
    }));
    
    // Insert shifts into the database
    const createdShifts = [];
    for (const shift of shiftsWithUserId) {
      const createdShift = await storage.createShift(shift);
      createdShifts.push(createdShift);
    }
    
    res.status(201).json({ 
      message: `Successfully imported ${createdShifts.length} shifts`,
      shifts: createdShifts
    });
  } catch (error) {
    console.error('Error importing shifts:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ error: `Failed to import shifts: ${errorMessage}` });
  }
}