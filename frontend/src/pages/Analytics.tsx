import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';

const Analytics: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4">Business Analytics</Typography>
      <Card sx={{ mt: 2 }}>
        <CardContent>
          <Typography>AI-Powered Business Intelligence</Typography>
          <Typography variant="body2" color="text.secondary">
            Comprehensive analytics dashboard for the AI agent financial ecosystem
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Analytics;
