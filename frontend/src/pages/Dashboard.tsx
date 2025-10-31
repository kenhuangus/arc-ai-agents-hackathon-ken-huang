import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Alert,
  Chip,
  LinearProgress,
} from '@mui/material';
import {
  SmartToy,
  Receipt,
  AccountBalance,
  TrendingUp,
  Security,
  Assessment,
} from '@mui/icons-material';

import { RootState, AppDispatch } from '../store';
import { fetchAIAgentStatus } from '../store/slices/aiAgentSlice';
import { fetchInvoices } from '../store/slices/invoicesSlice';

const Dashboard: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { stats } = useSelector((state: RootState) => state.aiAgent);
  const { invoices } = useSelector((state: RootState) => state.invoices);

  useEffect(() => {
    // Fetch dashboard data
    dispatch(fetchAIAgentStatus());
    dispatch(fetchInvoices({}));
  }, [dispatch]);

  const aiAgentStatus = stats?.enabled ? 'Active' : 'Inactive';
  const aiAgentColor = stats?.enabled ? 'success' : 'error';

  // Calculate invoice statistics
  const invoicesProcessed = invoices.length;
  const aiProcessedInvoices = invoices.filter(inv => inv.aiRiskScore).length;
  const approvedInvoices = invoices.filter(inv => inv.status === 'approved').length;
  const financedInvoices = invoices.filter(inv => inv.status === 'financed').length;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          ArcFi AI Agent Dashboard
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Sovereign AI-Powered Invoice Financing Platform
        </Typography>
      </Box>

      {/* AI Agent Status Banner */}
      <Alert
        severity={aiAgentStatus === 'Active' ? 'success' : 'warning'}
        sx={{ mb: 4 }}
        icon={<SmartToy />}
      >
        <Typography variant="body1">
          AI Agent System: <strong>{aiAgentStatus}</strong> |
          Wallet: {stats?.wallet?.address ? `${stats.wallet.address.slice(0, 6)}...${stats.wallet.address.slice(-4)}` : 'Not Available'} |
          Total Value: {stats?.wallet?.totalValue ? `$${stats.wallet.totalValue.toLocaleString()}` : 'N/A'}
        </Typography>
      </Alert>

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Receipt color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Invoices</Typography>
              </Box>
              <Typography variant="h4" color="primary">
                {invoicesProcessed}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Total Processed
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <SmartToy color="secondary" sx={{ mr: 1 }} />
                <Typography variant="h6">AI Processed</Typography>
              </Box>
              <Typography variant="h4" color="secondary">
                {aiProcessedInvoices}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Risk Analysis Completed
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <AccountBalance color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Financed</Typography>
              </Box>
              <Typography variant="h4" color="success">
                {financedInvoices}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Successfully Funded
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Security color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Approval Rate</Typography>
              </Box>
              <Typography variant="h4" color="warning">
                {invoicesProcessed > 0 ? Math.round((approvedInvoices / invoicesProcessed) * 100) : 0}%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                AI Approval Success
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* System Status */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                AI Agent System Status
              </Typography>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Status: <Chip
                    size="small"
                    label={aiAgentStatus}
                    color={aiAgentColor as any}
                    sx={{ ml: 1 }}
                  />
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Invoice Processor: {stats?.agents?.invoice?.status || 'Unknown'}
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Emergency Mode: {stats?.wallet?.emergencyMode ? 'ACTIVE' : 'Inactive'}
                </Typography>
                <Typography variant="body2">
                  Last Activity: {stats?.lastActivity ? new Date(stats.lastActivity).toLocaleString() : 'N/A'}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                System Health
              </Typography>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Blockchain Listener: {stats?.listeners?.blockchain?.isRunning ? 'Active' : 'Inactive'}
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Database Listener: {stats?.listeners?.database?.isRunning ? 'Active' : 'Inactive'}
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Circuit Breakers: {stats?.listeners?.blockchain?.queueSize || 0} queued events
                </Typography>
              </Box>

              <Typography variant="body2" sx={{ mb: 2 }}>
                Recent Activity Progress
              </Typography>
              <LinearProgress
                variant="determinate"
                value={aiAgentStatus === 'Active' ? 85 : 0}
                sx={{ height: 8, borderRadius: 4 }}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Invoices Summary */}
      <Card sx={{ mt: 4 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Recent Invoice Activity
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {invoices.slice(0, 6).map((invoice) => (
              <Chip
                key={invoice.id}
                label={`Invoice ${invoice.invoiceNumber || invoice.id.slice(0, 8)}`}
                color={invoice.status === 'financed' ? 'success' : invoice.aiRiskScore ? 'info' : 'default'}
                size="small"
              />
            ))}
          </Box>
          {invoices.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No invoices processed yet. Upload an invoice to see AI in action!
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default Dashboard;
