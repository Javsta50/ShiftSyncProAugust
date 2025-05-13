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
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!req.session.userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    let shifts: InsertShift[] = [];
    const fileExtension = path.extname(req.file.originalname).toLowerCase();
    
    // Parse shifts based on file type
    if (fileExtension === '.xml') {
      shifts = await parseXMLShifts(req.file.buffer.toString('utf-8'));
    } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
      shifts = parseExcelShifts(req.file.buffer);
    } else {
      return res.status(400).json({ 
        error: 'Unsupported file format. Please upload an XML or Excel file' 
      });
    }
    
    if (shifts.length === 0) {
      return res.status(400).json({ 
        error: 'No valid shifts found in the uploaded file' 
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