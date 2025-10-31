import React, { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Badge,
  Alert,
} from '@mui/material';
import {
  Menu,
  ChevronLeft,
  Dashboard,
  Receipt,
  Assessment,
  AccountBalance,
  SmartToy,
  Settings,
  Notifications,
} from '@mui/icons-material';

// Components
import DashboardPage from './pages/Dashboard';
import InvoicesPage from './pages/Invoices';
import PoolsPage from './pages/Pools';
import AIAgentPage from './pages/AIAgent';
import AnalyticsPage from './pages/Analytics';
import WalletConnect from './components/WalletConnect';

// Store
import { RootState, AppDispatch } from './store';
import { toggleSidebar, addNotification } from './store/slices/uiSlice';
import { fetchAIAgentStatus } from './store/slices/aiAgentSlice';
import io from 'socket.io-client';

const drawerWidth = 280;

const navigationItems = [
  { text: 'Dashboard', icon: <Dashboard />, path: '/' },
  { text: 'Invoices', icon: <Receipt />, path: '/invoices' },
  { text: 'Funding Pools', icon: <AccountBalance />, path: '/pools' },
  { text: 'AI Agents', icon: <SmartToy />, path: '/ai-agents' },
  { text: 'Analytics', icon: <Assessment />, path: '/analytics' },
];

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const { sidebarOpen } = useSelector((state: RootState) => state.ui);
  const { stats } = useSelector((state: RootState) => state.aiAgent);

  useEffect(() => {
    // Initialize AI agent status monitoring
    dispatch(fetchAIAgentStatus());

    // Set up real-time notifications (when backend is ready)
    // const socket = io('http://localhost:3001');
    // socket.on('ai-agent-activity', (data) => {
    //   dispatch(addNotification({
    //     type: 'info',
    //     message: `AI Agent: ${data.message}`,
    //     timestamp: new Date().toISOString()
    //   }));
    // });

    return () => {
      // socket.disconnect();
    };
  }, [dispatch]);

  const handleDrawerToggle = () => {
    dispatch(toggleSidebar());
  };

  // Show AI agent status indicator
  const aiAgentStatus = stats?.enabled ? 'Online' : 'Offline';
  const aiAgentColor = stats?.enabled ? 'success' : 'error';

  return (
    <Box sx={{ display: 'flex' }}>
      {/* App Bar */}
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <Menu />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            ArcFi AI Agent Platform
          </Typography>

          {/* AI Agent Status Indicator */}
          <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
            <SmartToy sx={{ mr: 1 }} />
            <Typography variant="body2">
              AI: <span style={{ color: aiAgentColor === 'success' ? '#4caf50' : '#f44336' }}>
                {aiAgentStatus}
              </span>
            </Typography>
          </Box>

          <WalletConnect />
        </Toolbar>
      </AppBar>

      {/* Navigation Drawer */}
      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
        aria-label="navigation menu"
      >
        <Drawer
          variant="temporary"
          open={sidebarOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawerContent()}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawerContent()}
        </Drawer>
      </Box>

      {/* Main Content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          mt: '64px', // AppBar height
        }}
      >
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/pools" element={<PoolsPage />} />
          <Route path="/ai-agents" element={<AIAgentPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
        </Routes>
      </Box>
    </Box>
  );
}

// Drawer content component
function drawerContent() {
  return (
    <>
      <Toolbar
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: [1],
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
          ArcFi Platform
        </Typography>
        <Typography variant="caption" color="text.secondary">
          v1.0
        </Typography>
      </Toolbar>
      <Divider />

      <List>
        {navigationItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton component="a" href={item.path}>
              <ListItemIcon>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      <Divider />

      <Box sx={{ p: 2 }}>
        <Alert severity="info" variant="outlined">
          <Typography variant="body2">
            AI Agent System: Sovereign autonomous financial operations with enterprise security.
          </Typography>
        </Alert>
      </Box>
    </>
  );
}

export default App;
