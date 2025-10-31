import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';

const Invoices: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4">Invoice Management</Typography>
      <Card sx={{ mt: 2 }}>
        <CardContent>
          <Typography>AI-Powered Invoice Processing</Typography>
          <Typography variant="body2" color="text.secondary">
            Upload invoices for automatic AI risk assessment and financing
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Invoices;
