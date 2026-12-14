using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("山海诡卷")]
[assembly: AssemblyDescription("山海诡卷 · 本地 AI 长篇小说创作工作台")]
[assembly: AssemblyProduct("山海诡卷")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace ShanHaiScroll.Launcher
{
    internal sealed class LaunchOptions
    {
        public int PreferredPort = 4173;
        public bool NoBrowser = false;
        public bool PreferBrowserTab = false;
        public bool SelfTest = false;
    }

    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static int Main(string[] args)
        {
            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            LaunchOptions opts = ParseArgs(args);
            string appDir = ResolveAppDir();
            string serverJs = Path.Combine(appDir, "server.mjs");

            if (!File.Exists(serverJs))
            {
                string msg = string.Format("未在当前目录找到 server.mjs：\n{0}\n\n请将「山海诡卷.exe」放在程序根目录中运行。", appDir);
                if (!opts.SelfTest)
                {
                    MessageBox.Show(msg, "山海诡卷 · 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
                return 2;
            }

            if (opts.SelfTest)
            {
                return RunSelfTest(appDir, opts);
            }

            string mutexName = "Local\\ShanHaiScroll_Tray_" + ComputeShortHash(appDir.ToLowerInvariant());
            bool createdNew = false;
            Mutex instanceMutex = null;
            try
            {
                instanceMutex = new Mutex(true, mutexName, out createdNew);
                if (!createdNew)
                {
                    // Already running: open active URL immediately and exit quietly
                    int activePort = ReadActivePort(appDir, opts.PreferredPort);
                    string activeUrl = string.Format("http://127.0.0.1:{0}/", activePort);
                    if (!opts.NoBrowser)
                    {
                        if (opts.PreferBrowserTab) BrowserHelper.OpenDefaultBrowser(activeUrl);
                        else BrowserHelper.OpenDesktopWindow(activeUrl);
                    }
                    return 0;
                }

                using (TrayAppContext ctx = new TrayAppContext(appDir, opts))
                {
                    if (ctx.StartUp())
                    {
                        Application.Run(ctx);
                    }
                }
                return 0;
            }
            finally
            {
                if (instanceMutex != null)
                {
                    if (createdNew)
                    {
                        try { instanceMutex.ReleaseMutex(); } catch { }
                    }
                    instanceMutex.Dispose();
                }
            }
        }

        private static LaunchOptions ParseArgs(string[] args)
        {
            LaunchOptions opts = new LaunchOptions();
            string envPort = Environment.GetEnvironmentVariable("SHANHAI_PORT");
            int parsedEnv;
            if (!string.IsNullOrEmpty(envPort) && int.TryParse(envPort, out parsedEnv) && parsedEnv > 1024 && parsedEnv < 65535)
            {
                opts.PreferredPort = parsedEnv;
            }

            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    string a = (args[i] ?? "").Trim();
                    if (a.Equals("--no-browser", StringComparison.OrdinalIgnoreCase)) opts.NoBrowser = true;
                    else if (a.Equals("--mode=browser", StringComparison.OrdinalIgnoreCase)) opts.PreferBrowserTab = true;
                    else if (a.Equals("--mode=app", StringComparison.OrdinalIgnoreCase)) opts.PreferBrowserTab = false;
                    else if (a.Equals("--self-test", StringComparison.OrdinalIgnoreCase)) opts.SelfTest = true;
                    else if (a.StartsWith("--port=", StringComparison.OrdinalIgnoreCase))
                    {
                        int p;
                        if (int.TryParse(a.Substring(7), out p) && p > 1024 && p < 65535) opts.PreferredPort = p;
                    }
                }
            }
            return opts;
        }

        private static string ResolveAppDir()
        {
            string exeDir = Path.GetDirectoryName(Application.ExecutablePath) ?? Environment.CurrentDirectory;
            if (File.Exists(Path.Combine(exeDir, "server.mjs"))) return exeDir;
            string parent = Path.GetDirectoryName(exeDir);
            if (!string.IsNullOrEmpty(parent) && File.Exists(Path.Combine(parent, "server.mjs"))) return parent;
            return exeDir;
        }

        private static string ComputeShortHash(string input)
        {
            using (SHA256 sha = SHA256.Create())
            {
                byte[] bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(input));
                StringBuilder sb = new StringBuilder(16);
                for (int i = 0; i < 8; i++) sb.Append(bytes[i].ToString("x2"));
                return sb.ToString();
            }
        }

        private static int ReadActivePort(string appDir, int fallbackPort)
        {
            try
            {
                string portFile = Path.Combine(appDir, ".shanhai", "logs", "active-port.txt");
                if (File.Exists(portFile))
                {
                    int p;
                    if (int.TryParse(File.ReadAllText(portFile).Trim(), out p) && p > 1024 && p < 65535)
                    {
                        if (ServerManager.CheckHealth(p)) return p;
                    }
                }
            }
            catch { }
            return fallbackPort;
        }

        private static int RunSelfTest(string appDir, LaunchOptions opts)
        {
            string logDir = Path.Combine(appDir, ".shanhai", "logs");
            Directory.CreateDirectory(logDir);
            string reportFile = Path.Combine(logDir, "self-test.txt");
            StringBuilder sb = new StringBuilder();
            ServerManager mgr = new ServerManager(appDir, opts.PreferredPort);
            try
            {
                string nodeExe = ServerManager.FindNodeExe(appDir);
                sb.AppendLine("nodeExe=" + (nodeExe ?? "NOT_FOUND"));
                if (string.IsNullOrEmpty(nodeExe))
                {
                    sb.AppendLine("result=FAIL_NO_NODE");
                    File.WriteAllText(reportFile, sb.ToString(), Encoding.UTF8);
                    return 3;
                }

                string err;
                bool started = mgr.StartFresh(nodeExe, true, out err);
                sb.AppendLine("started=" + started);
                sb.AppendLine("port=" + mgr.ActivePort);
                sb.AppendLine("pid=" + mgr.ServerPid);
                if (!started)
                {
                    sb.AppendLine("error=" + err);
                    sb.AppendLine("result=FAIL_START");
                    File.WriteAllText(reportFile, sb.ToString(), Encoding.UTF8);
                    return 4;
                }

                bool healthy = ServerManager.CheckHealth(mgr.ActivePort);
                sb.AppendLine("healthy=" + healthy);

                bool stoppedCleanly = mgr.Stop();
                sb.AppendLine("stoppedCleanly=" + stoppedCleanly);
                sb.AppendLine("result=" + (healthy && stoppedCleanly ? "PASS" : "FAIL"));
                File.WriteAllText(reportFile, sb.ToString(), Encoding.UTF8);
                return (healthy && stoppedCleanly) ? 0 : 5;
            }
            catch (Exception ex)
            {
                sb.AppendLine("exception=" + ex.ToString());
                sb.AppendLine("result=FAIL_EXCEPTION");
                try { File.WriteAllText(reportFile, sb.ToString(), Encoding.UTF8); } catch { }
                return 6;
            }
            finally
            {
                try { mgr.Stop(); } catch { }
            }
        }
    }

    internal static class BrowserHelper
    {
        public static void OpenDesktopWindow(string url)
        {
            string browserExe = FindChromiumBrowser();
            if (!string.IsNullOrEmpty(browserExe))
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = browserExe;
                    psi.Arguments = string.Format("--app=\"{0}\" --new-window", url);
                    psi.UseShellExecute = false;
                    Process.Start(psi);
                    return;
                }
                catch { }
            }
            OpenDefaultBrowser(url);
        }

        public static void OpenDefaultBrowser(string url)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(url);
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            catch { }
        }

        private static string FindChromiumBrowser()
        {
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new string[]
            {
                Path.Combine(pf86, "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(pf, "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(local, "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(pf, "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(pf86, "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(local, "Google\\Chrome\\Application\\chrome.exe")
            };

            for (int i = 0; i < candidates.Length; i++)
            {
                if (!string.IsNullOrEmpty(candidates[i]) && File.Exists(candidates[i]))
                {
                    return candidates[i];
                }
            }

            string regEdge = QueryAppPath("msedge.exe");
            if (!string.IsNullOrEmpty(regEdge)) return regEdge;
            string regChrome = QueryAppPath("chrome.exe");
            if (!string.IsNullOrEmpty(regChrome)) return regChrome;
            return null;
        }

        private static string QueryAppPath(string exeName)
        {
            string subKey = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\" + exeName;
            RegistryKey[] roots = new RegistryKey[] { Registry.LocalMachine, Registry.CurrentUser };
            for (int i = 0; i < roots.Length; i++)
            {
                try
                {
                    using (RegistryKey key = roots[i].OpenSubKey(subKey))
                    {
                        if (key != null)
                        {
                            string val = key.GetValue("") as string;
                            if (!string.IsNullOrEmpty(val) && File.Exists(val)) return val;
                        }
                    }
                }
                catch { }
            }
            return null;
        }
    }

    internal sealed class ServerManager
    {
        private readonly string _appDir;
        private readonly int _preferredPort;
        private readonly object _logLock = new object();
        private Process _process;
        private string _shutdownToken;

        public int ActivePort { get; private set; }
        public bool IsExternal { get; private set; }
        public string LogFilePath { get; private set; }
        public string DataDirPath { get; private set; }
        public int ServerPid { get { return (_process != null && !_process.HasExited) ? _process.Id : 0; } }
        public bool IsRunning
        {
            get
            {
                if (IsExternal) return CheckHealth(ActivePort);
                return _process != null && !_process.HasExited;
            }
        }

        public event Action UnexpectedExit;

        public ServerManager(string appDir, int preferredPort)
        {
            _appDir = appDir;
            _preferredPort = preferredPort;
            ActivePort = preferredPort;
            DataDirPath = Path.Combine(appDir, ".shanhai");
            string logDir = Path.Combine(DataDirPath, "logs");
            Directory.CreateDirectory(logDir);
            LogFilePath = Path.Combine(logDir, "server.log");
        }

        public static string FindNodeExe(string appDir)
        {
            string[] localCandidates = new string[]
            {
                Path.Combine(appDir, "runtime\\node.exe"),
                Path.Combine(appDir, "node.exe")
            };
            for (int i = 0; i < localCandidates.Length; i++)
            {
                if (File.Exists(localCandidates[i])) return localCandidates[i];
            }

            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] dirs = pathEnv.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < dirs.Length; i++)
            {
                try
                {
                    string p = Path.Combine(dirs[i].Trim().Trim('"'), "node.exe");
                    if (File.Exists(p)) return p;
                }
                catch { }
            }

            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] common = new string[]
            {
                Path.Combine(pf, "nodejs\\node.exe"),
                "D:\\Program Files\\nodejs\\node.exe",
                "E:\\Program Files\\nodejs\\node.exe",
                Path.Combine(local, "Programs\\nodejs\\node.exe"),
                Path.Combine(pf86, "nodejs\\node.exe")
            };
            for (int i = 0; i < common.Length; i++)
            {
                if (File.Exists(common[i])) return common[i];
            }
            return null;
        }

        public static bool CheckHealth(int port)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(string.Format("http://127.0.0.1:{0}/api/health", port));
                req.Method = "GET";
                req.Timeout = 1200;
                req.ReadWriteTimeout = 1200;
                req.Proxy = null;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    if ((int)resp.StatusCode != 200) return false;
                    using (StreamReader sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                    {
                        string body = sr.ReadToEnd();
                        return body.IndexOf("shanhai-scroll", StringComparison.OrdinalIgnoreCase) >= 0;
                    }
                }
            }
            catch
            {
                return false;
            }
        }

        private static bool IsPortAvailable(int port)
        {
            TcpListener listener = null;
            try
            {
                listener = new TcpListener(IPAddress.Loopback, port);
                listener.Start();
                return true;
            }
            catch
            {
                return false;
            }
            finally
            {
                if (listener != null)
                {
                    try { listener.Stop(); } catch { }
                }
            }
        }

        private int PickFreePort(int startPort)
        {
            for (int p = startPort; p <= Math.Min(65000, startPort + 40); p++)
            {
                if (IsPortAvailable(p)) return p;
            }
            return startPort;
        }

        public bool StartOrAttach(out string errorMessage)
        {
            errorMessage = "";
            if (CheckHealth(_preferredPort))
            {
                ActivePort = _preferredPort;
                IsExternal = true;
                SaveActivePort(ActivePort);
                AppendLog(string.Format("[Launcher] 检测到已有山海诡卷服务运行于端口 {0}，直接接管连接。", ActivePort));
                return true;
            }

            string nodeExe = FindNodeExe(_appDir);
            if (string.IsNullOrEmpty(nodeExe))
            {
                errorMessage = "未检测到 Node.js 运行环境（需 Node.js 20 或以上版本）。\n\n解决方法：\n1. 使用包含 runtime\\node.exe 的「山海诡卷-便携版」压缩包；\n2. 或安装 Node.js 官网 LTS 版本后重新双击启动。";
                return false;
            }

            return StartFresh(nodeExe, false, out errorMessage);
        }

        public bool StartFresh(string nodeExe, bool disableAutoOllama, out string errorMessage)
        {
            errorMessage = "";
            IsExternal = false;
            RotateLogIfLarge();

            int port = PickFreePort(_preferredPort);
            ActivePort = port;
            _shutdownToken = CreateToken();

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = nodeExe;
            psi.Arguments = "\"server.mjs\"";
            psi.WorkingDirectory = _appDir;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;
            psi.EnvironmentVariables["SHANHAI_PORT"] = port.ToString();
            psi.EnvironmentVariables["SHANHAI_SHUTDOWN_TOKEN"] = _shutdownToken;
            if (disableAutoOllama)
            {
                psi.EnvironmentVariables["SHANHAI_AUTO_OLLAMA"] = "0";
            }

            AppendLog(string.Format("========== 启动山海诡卷 ({0}) | Node: {1} | Port: {2} ==========",
                DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"), nodeExe, port));

            Process proc = new Process();
            proc.StartInfo = psi;
            proc.EnableRaisingEvents = true;
            proc.OutputDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (e.Data != null) AppendLog(e.Data);
            };
            proc.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e)
            {
                if (e.Data != null) AppendLog("[ERR] " + e.Data);
            };
            proc.Exited += delegate(object s, EventArgs e)
            {
                if (_process == proc)
                {
                    AppendLog("[Launcher] 后台服务进程已退出，退出码：" + SafeExitCode(proc));
                    Action handler = UnexpectedExit;
                    if (handler != null) handler();
                }
            };

            try
            {
                proc.Start();
                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
                _process = proc;
            }
            catch (Exception ex)
            {
                errorMessage = "启动后台服务失败：" + ex.Message;
                AppendLog("[Launcher] 启动失败：" + ex.Message);
                return false;
            }

            // Wait up to 12 seconds for /api/health
            DateTime deadline = DateTime.UtcNow.AddSeconds(12);
            while (DateTime.UtcNow < deadline)
            {
                if (proc.HasExited)
                {
                    errorMessage = "后台服务启动后立即退出（退出码 " + SafeExitCode(proc) + "），请点击查看运行日志排查。";
                    return false;
                }
                if (CheckHealth(port))
                {
                    SaveActivePort(port);
                    return true;
                }
                Thread.Sleep(150);
            }

            errorMessage = string.Format("服务在端口 {0} 启动超时（12 秒），请查看运行日志排查。", port);
            Stop();
            return false;
        }

        public bool Stop()
        {
            Process proc = _process;
            _process = null;
            if (IsExternal || proc == null)
            {
                return true;
            }

            try
            {
                if (!proc.HasExited && !string.IsNullOrEmpty(_shutdownToken))
                {
                    SendGracefulShutdown(ActivePort, _shutdownToken);
                    if (proc.WaitForExit(3500))
                    {
                        AppendLog("[Launcher] 服务已安全退出。");
                        return true;
                    }
                }
                if (!proc.HasExited)
                {
                    proc.Kill();
                    proc.WaitForExit(2000);
                    AppendLog("[Launcher] 服务超时，已强制结束进程。");
                }
                return proc.HasExited;
            }
            catch
            {
                return true;
            }
            finally
            {
                try { proc.Dispose(); } catch { }
            }
        }

        private static void SendGracefulShutdown(int port, string token)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(string.Format("http://127.0.0.1:{0}/api/shutdown", port));
                req.Method = "POST";
                req.Timeout = 1500;
                req.ReadWriteTimeout = 1500;
                req.ContentLength = 0;
                req.Proxy = null;
                req.Headers.Add("x-shanhai-token", token);
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    // ignored
                }
            }
            catch { }
        }

        private static string CreateToken()
        {
            byte[] buf = new byte[18];
            using (RNGCryptoServiceProvider rng = new RNGCryptoServiceProvider())
            {
                rng.GetBytes(buf);
            }
            return BitConverter.ToString(buf).Replace("-", "").ToLowerInvariant();
        }

        private static int SafeExitCode(Process proc)
        {
            try { return proc.ExitCode; } catch { return -1; }
        }

        private void SaveActivePort(int port)
        {
            try
            {
                string portFile = Path.Combine(DataDirPath, "logs", "active-port.txt");
                File.WriteAllText(portFile, port.ToString(), Encoding.UTF8);
            }
            catch { }
        }

        private void RotateLogIfLarge()
        {
            try
            {
                FileInfo fi = new FileInfo(LogFilePath);
                if (fi.Exists && fi.Length > 2 * 1024 * 1024)
                {
                    string prev = LogFilePath + ".old";
                    if (File.Exists(prev)) File.Delete(prev);
                    File.Move(LogFilePath, prev);
                }
            }
            catch { }
        }

        private void AppendLog(string line)
        {
            lock (_logLock)
            {
                try
                {
                    File.AppendAllText(LogFilePath, line + Environment.NewLine, Encoding.UTF8);
                }
                catch { }
            }
        }
    }

    internal sealed class TrayAppContext : ApplicationContext
    {
        private const string AutoStartRegPath = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run";
        private const string AutoStartValueName = "ShanHaiScroll";

        private readonly string _appDir;
        private readonly LaunchOptions _opts;
        private readonly ServerManager _server;
        private readonly Control _uiInvoker;
        private NotifyIcon _tray;
        private ToolStripMenuItem _statusItem;
        private ToolStripMenuItem _restartItem;
        private ToolStripMenuItem _autoStartItem;
        private bool _exiting = false;

        public TrayAppContext(string appDir, LaunchOptions opts)
        {
            _appDir = appDir;
            _opts = opts;
            _server = new ServerManager(appDir, opts.PreferredPort);
            _uiInvoker = new Control();
            IntPtr handle = _uiInvoker.Handle; // force handle creation on UI thread
            GC.KeepAlive(handle);

            _server.UnexpectedExit += OnServerUnexpectedExit;
            BuildTray();
        }

        private string CurrentUrl
        {
            get { return string.Format("http://127.0.0.1:{0}/", _server.ActivePort); }
        }

        private void BuildTray()
        {
            ContextMenuStrip menu = new ContextMenuStrip();

            ToolStripMenuItem openAppItem = new ToolStripMenuItem("打开山海诡卷（桌面窗口）");
            openAppItem.Font = new Font(openAppItem.Font, FontStyle.Bold);
            openAppItem.Click += delegate { BrowserHelper.OpenDesktopWindow(CurrentUrl); };

            ToolStripMenuItem openBrowserItem = new ToolStripMenuItem("在默认浏览器中打开");
            openBrowserItem.Click += delegate { BrowserHelper.OpenDefaultBrowser(CurrentUrl); };

            ToolStripMenuItem copyUrlItem = new ToolStripMenuItem("复制访问地址");
            copyUrlItem.Click += delegate
            {
                try
                {
                    Clipboard.SetText(CurrentUrl);
                    ShowBalloon("已复制访问地址", CurrentUrl, ToolTipIcon.Info);
                }
                catch { }
            };

            _statusItem = new ToolStripMenuItem("状态：正在启动…");
            _statusItem.Enabled = false;

            _restartItem = new ToolStripMenuItem("重启本地服务");
            _restartItem.Click += delegate { RestartServer(); };

            ToolStripMenuItem openDataItem = new ToolStripMenuItem("打开数据与备份目录");
            openDataItem.Click += delegate
            {
                try
                {
                    Directory.CreateDirectory(_server.DataDirPath);
                    Process.Start("explorer.exe", "\"" + _server.DataDirPath + "\"");
                }
                catch { }
            };

            ToolStripMenuItem openLogItem = new ToolStripMenuItem("查看运行日志");
            openLogItem.Click += delegate
            {
                try
                {
                    if (!File.Exists(_server.LogFilePath)) File.WriteAllText(_server.LogFilePath, "", Encoding.UTF8);
                    Process.Start("notepad.exe", "\"" + _server.LogFilePath + "\"");
                }
                catch { }
            };

            _autoStartItem = new ToolStripMenuItem("开机静默自启");
            _autoStartItem.CheckOnClick = true;
            _autoStartItem.Checked = IsAutoStartEnabled();
            _autoStartItem.Click += delegate { ToggleAutoStart(_autoStartItem.Checked); };

            ToolStripMenuItem exitItem = new ToolStripMenuItem("退出并关闭服务");
            exitItem.Click += delegate { ShutdownAndExit(); };

            menu.Items.Add(openAppItem);
            menu.Items.Add(openBrowserItem);
            menu.Items.Add(copyUrlItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(_statusItem);
            menu.Items.Add(_restartItem);
            menu.Items.Add(openDataItem);
            menu.Items.Add(openLogItem);
            menu.Items.Add(_autoStartItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(exitItem);

            Icon icon = null;
            try { icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            if (icon == null) icon = SystemIcons.Application;

            _tray = new NotifyIcon();
            _tray.Icon = icon;
            _tray.Text = "山海诡卷 · 正在启动…";
            _tray.ContextMenuStrip = menu;
            _tray.Visible = true;
            _tray.DoubleClick += delegate { BrowserHelper.OpenDesktopWindow(CurrentUrl); };
            _tray.BalloonTipClicked += delegate { BrowserHelper.OpenDesktopWindow(CurrentUrl); };
        }

        public bool StartUp()
        {
            string err;
            if (!_server.StartOrAttach(out err))
            {
                _tray.Visible = false;
                MessageBox.Show(err, "山海诡卷 · 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return false;
            }

            RefreshStatus();

            if (!_opts.NoBrowser)
            {
                if (_opts.PreferBrowserTab) BrowserHelper.OpenDefaultBrowser(CurrentUrl);
                else BrowserHelper.OpenDesktopWindow(CurrentUrl);
            }

            string tip = _server.IsExternal
                ? string.Format("已连接到运行中的服务（端口 {0}），双击托盘图标可随时打开。", _server.ActivePort)
                : string.Format("本地服务已就绪（{0}），双击托盘图标可随时打开创作台。", CurrentUrl);
            ShowBalloon("山海诡卷已启动", tip, ToolTipIcon.Info);
            return true;
        }

        private void RefreshStatus()
        {
            if (_server.IsRunning)
            {
                string modeTag = _server.IsExternal ? "已连接现有服务" : ("运行中 · PID " + _server.ServerPid);
                _statusItem.Text = string.Format("状态：{0} · 端口 {1}", modeTag, _server.ActivePort);
                _tray.Text = string.Format("山海诡卷 ({0})", _server.ActivePort);
                _restartItem.Enabled = !_server.IsExternal;
            }
            else
            {
                _statusItem.Text = "状态：已停止（可点击重启）";
                _tray.Text = "山海诡卷 · 服务已停止";
                _restartItem.Enabled = true;
            }
        }

        private void OnServerUnexpectedExit()
        {
            if (_exiting) return;
            try
            {
                _uiInvoker.BeginInvoke((MethodInvoker)delegate
                {
                    if (_exiting) return;
                    RefreshStatus();
                    ShowBalloon("山海诡卷服务已停止", "后台服务意外退出，可右键托盘图标点击「重启本地服务」或查看运行日志。", ToolTipIcon.Warning);
                });
            }
            catch { }
        }

        private void RestartServer()
        {
            _statusItem.Text = "状态：正在重启…";
            _server.Stop();
            string nodeExe = ServerManager.FindNodeExe(_appDir);
            if (string.IsNullOrEmpty(nodeExe))
            {
                MessageBox.Show("未找到 Node.js 运行环境，无法重启。", "山海诡卷", MessageBoxButtons.OK, MessageBoxIcon.Error);
                RefreshStatus();
                return;
            }
            string err;
            if (_server.StartFresh(nodeExe, false, out err))
            {
                RefreshStatus();
                ShowBalloon("山海诡卷已重启", "本地服务已在端口 " + _server.ActivePort + " 恢复运行。", ToolTipIcon.Info);
            }
            else
            {
                RefreshStatus();
                MessageBox.Show(err, "山海诡卷 · 重启失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void ShutdownAndExit()
        {
            if (_exiting) return;
            _exiting = true;
            try
            {
                _tray.Visible = false;
                _server.Stop();
            }
            finally
            {
                ExitThread();
            }
        }

        private void ShowBalloon(string title, string text, ToolTipIcon icon)
        {
            try
            {
                if (_tray != null && _tray.Visible)
                {
                    _tray.ShowBalloonTip(3000, title, text, icon);
                }
            }
            catch { }
        }

        private static bool IsAutoStartEnabled()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(AutoStartRegPath, false))
                {
                    if (key == null) return false;
                    string val = key.GetValue(AutoStartValueName) as string;
                    return !string.IsNullOrEmpty(val);
                }
            }
            catch { return false; }
        }

        private void ToggleAutoStart(bool enable)
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(AutoStartRegPath, true))
                {
                    if (key == null) return;
                    if (enable)
                    {
                        key.SetValue(AutoStartValueName, "\"" + Application.ExecutablePath + "\" --no-browser");
                        ShowBalloon("已开启开机静默自启", "下次开机将在系统托盘静默运行山海诡卷服务。", ToolTipIcon.Info);
                    }
                    else
                    {
                        key.DeleteValue(AutoStartValueName, false);
                        ShowBalloon("已关闭开机自启", "山海诡卷将不会随系统自动启动。", ToolTipIcon.Info);
                    }
                }
            }
            catch (Exception ex)
            {
                _autoStartItem.Checked = !enable;
                MessageBox.Show("设置开机自启失败：" + ex.Message, "山海诡卷", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                if (_tray != null)
                {
                    _tray.Visible = false;
                    _tray.Dispose();
                    _tray = null;
                }
                if (_uiInvoker != null) _uiInvoker.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
