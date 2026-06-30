import { useState, useEffect, useRef } from "react";

// ════════════════════════════════════════════════════════
// CONFIG
// ════════════════════════════════════════════════════════
const SUPA_URL = "https://vsaetjgbazfbrmrzgbok.supabase.co";
const SUPA_KEY = "sb_publishable_9vCyuCf7YpEcd20swKTS0g_cz15cjpu";

// ════════════════════════════════════════════════════════
// THEME
// ════════════════════════════════════════════════════════
const P = {
  bg:"#030b14", bgCard:"#081524", bgInput:"#0d1f33", border:"#163650",
  accent:"#0ea5e9", teal:"#14b8a6", tealDark:"#0d9488", tealGlow:"#14b8a622",
  gold:"#f59e0b", green:"#22d3a0", purple:"#a78bfa", pink:"#f472b6",
  red:"#f87171", text:"#dff1ff", muted:"#6b90ae", white:"#ffffff",
  grad1:"linear-gradient(135deg, #0ea5e9, #14b8a6)",
};

// ════════════════════════════════════════════════════════
// AUTH MODULE — thin wrapper over Supabase Auth REST API
// ════════════════════════════════════════════════════════
const Auth = {
  async signUp(email, password) {
    const res = await fetch(`${SUPA_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": SUPA_KEY },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },
  async signIn(email, password) {
    const res = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": SUPA_KEY },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },
  async getUser(token) {
    const res = await fetch(`${SUPA_URL}/auth/v1/user`, {
      headers: { "apikey": SUPA_KEY, "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return res.json();
  },
  saveSession(session) {
    localStorage.setItem("nalaa_session", JSON.stringify(session));
  },
  loadSession() {
    try { return JSON.parse(localStorage.getItem("nalaa_session")); } catch { return null; }
  },
  clearSession() {
    localStorage.removeItem("nalaa_session");
  },
};

// ════════════════════════════════════════════════════════
// DB MODULE — thin wrapper over Supabase REST (PostgREST)
// ════════════════════════════════════════════════════════
function makeDb(token) {
  return async (path, method = "GET", body = null) => {
    const res = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPA_KEY,
        "Authorization": `Bearer ${token || SUPA_KEY}`,
        "Prefer": method === "POST" ? "return=representation" : "return=minimal",
      },
      body: body ? JSON.stringify(body) : null,
    });
    if (method === "GET" || (method === "POST" && res.status === 201)) {
      try { return await res.json(); } catch { return []; }
    }
    return res.ok;
  };
}

// ════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════
const todayKey = () => new Date().toISOString().split("T")[0];
const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

// ════════════════════════════════════════════════════════
// MAIN APP — routes between Auth screens and main Shell
// ════════════════════════════════════════════════════════
export default function NalaaApp() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState("home");

  useEffect(() => {
    const s = Auth.loadSession();
    if (s?.access_token) {
      Auth.getUser(s.access_token).then(u => {
        if (u && !u.error) setSession(s);
        else Auth.clearSession();
        setChecking(false);
      });
    } else {
      setChecking(false);
    }
  }, []);

  const handleAuthed = (s) => {
    Auth.saveSession(s);
    setSession(s);
  };

  const handleLogout = () => {
    Auth.clearSession();
    setSession(null);
    setTab("home");
  };

  if (checking) return <SplashScreen />;
  if (!session) return <AuthScreen onAuthed={handleAuthed} />;

  return <Shell session={session} tab={tab} setTab={setTab} onLogout={handleLogout} />;
}

// ════════════════════════════════════════════════════════
// SPLASH
// ════════════════════════════════════════════════════════
function SplashScreen() {
  return (
    <div style={{ minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", gap:16 }}>
      <div style={{ fontSize:56 }}>🌿</div>
      <div style={{ fontSize:32, fontWeight:900, background:P.grad1,
        WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>நலா</div>
      <div style={{ fontSize:12, color:P.muted }}>Loading...</div>
      <style>{`*{box-sizing:border-box} body{margin:0}`}</style>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// AUTH SCREEN — Login / Signup
// ════════════════════════════════════════════════════════
function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState("login"); // login | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const s = {
    wrap: { minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column",
      justifyContent:"center", padding:"24px 24px", maxWidth:420, margin:"0 auto" },
    input: { width:"100%", background:P.bgInput, border:`1px solid ${P.border}`, borderRadius:10,
      padding:"13px 14px", color:P.text, fontSize:14, outline:"none", marginBottom:12, boxSizing:"border-box" },
    btn: { width:"100%", padding:14, borderRadius:12, border:"none", background:P.grad1,
      color:P.white, fontSize:15, fontWeight:700, cursor:"pointer", marginTop:6 },
  };

  const submit = async () => {
    setError("");
    if (!email.trim() || !password.trim() || (mode==="signup" && !name.trim())) {
      setError("எல்லா fields-ஐயும் fill பண்ணு da");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await Auth.signUp(email.trim(), password);
        if (res.error || res.msg) { setError(res.error_description || res.msg || "Signup failed"); setLoading(false); return; }
        if (!res.access_token) {
          // email confirmation may be required, but try sign-in flow anyway (Supabase often returns session directly when confirmations disabled)
          const login = await Auth.signIn(email.trim(), password);
          if (login.access_token) {
            await createProfile(login.access_token, login.user.id, name.trim());
            onAuthed(login);
          } else {
            setError("Account created! Confirm your email-ஐ பாத்து login பண்ணு.");
          }
        } else {
          await createProfile(res.access_token, res.user.id, name.trim());
          onAuthed(res);
        }
      } else {
        const res = await Auth.signIn(email.trim(), password);
        if (res.error || res.error_description) { setError(res.error_description || "Login failed. Check email/password."); setLoading(false); return; }
        onAuthed(res);
      }
    } catch (e) {
      setError("Connection issue. Try again da!");
    }
    setLoading(false);
  };

  const createProfile = async (token, userId, fullName) => {
    const db = makeDb(token);
    await db("profiles", "POST", { id: userId, name: fullName });
  };

  return (
    <div style={s.wrap}>
      <div style={{ textAlign:"center", marginBottom:32 }}>
        <div style={{ fontSize:48, marginBottom:8 }}>🌿</div>
        <div style={{ fontSize:30, fontWeight:900, background:P.grad1,
          WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>நலா</div>
        <div style={{ fontSize:12, color:P.muted, marginTop:4, letterSpacing:1 }}>YOUR AI LIFE COMPANION</div>
      </div>

      <div style={{ display:"flex", background:P.bgCard, borderRadius:12, padding:4, marginBottom:20 }}>
        {["login","signup"].map(m=>(
          <button key={m} onClick={()=>{ setMode(m); setError(""); }}
            style={{ flex:1, padding:"10px 0", borderRadius:9, border:"none", cursor:"pointer",
              background: mode===m ? P.grad1 : "transparent",
              color: mode===m ? P.white : P.muted, fontSize:13, fontWeight:700 }}>
            {m==="login" ? "Login" : "Sign Up"}
          </button>
        ))}
      </div>

      {mode==="signup" && (
        <input style={s.input} placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} />
      )}
      <input style={s.input} type="email" placeholder="Email" value={email}
        onChange={e=>setEmail(e.target.value)} />
      <input style={s.input} type="password" placeholder="Password" value={password}
        onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} />

      {error && <div style={{ color:P.red, fontSize:12, marginBottom:10 }}>{error}</div>}

      <button style={{ ...s.btn, opacity: loading?0.6:1 }} onClick={submit} disabled={loading}>
        {loading ? "⏳ Please wait..." : mode==="login" ? "Login →" : "Create Account 🌿"}
      </button>

      <div style={{ textAlign:"center", fontSize:11, color:P.muted, marginTop:20 }}>
        🔒 Secured by Supabase Auth
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// SHELL — bottom nav + tab router
// ════════════════════════════════════════════════════════
function Shell({ session, tab, setTab, onLogout }) {
  const db = useRef(makeDb(session.access_token)).current;
  const userId = session.user.id;

  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    (async () => {
      const rows = await db(`profiles?id=eq.${userId}`);
      if (rows && rows.length > 0) setProfile(rows[0]);
      else setProfile({ id: userId, name: session.user.email.split("@")[0] });
      setLoadingProfile(false);
    })();
  }, [userId]);

  const TABS = [
    { id:"home",    emoji:"🏠", label:"Home" },
    { id:"chat",    emoji:"💬", label:"Chat" },
    { id:"tasks",   emoji:"✅", label:"Tasks" },
    { id:"journal", emoji:"📔", label:"Journal" },
    { id:"profile", emoji:"👤", label:"Profile" },
  ];

  if (loadingProfile) return <SplashScreen />;

  return (
    <div style={{ minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column",
      maxWidth:480, margin:"0 auto" }}>

      <div style={{ background:P.bgCard, borderBottom:`1px solid ${P.border}`, padding:"12px 18px",
        display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:10 }}>
        <div style={{ fontSize:18, fontWeight:900, background:P.grad1,
          WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>நலா</div>
        <div style={{ fontSize:11, color:P.teal, background:P.tealGlow, padding:"3px 10px", borderRadius:10 }}>
          {profile?.name || "You"}
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", paddingBottom:80 }}>
        {tab==="home"    && <HomeTab profile={profile} db={db} userId={userId} setTab={setTab} />}
        {tab==="chat"    && <ChatTab profile={profile} db={db} userId={userId} />}
        {tab==="tasks"   && <TasksTab db={db} userId={userId} />}
        {tab==="journal" && <JournalTab db={db} userId={userId} />}
        {tab==="profile" && <ProfileTab profile={profile} setProfile={setProfile} db={db} userId={userId} onLogout={onLogout} />}
      </div>

      <div style={{ position:"fixed", bottom:0, left:"50%", transform:"translateX(-50%)", width:"100%",
        maxWidth:480, background:P.bgCard, borderTop:`1px solid ${P.border}`, display:"flex", zIndex:10 }}>
        {TABS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{ flex:1, padding:"9px 0 7px", background:"none", border:"none",
              color: tab===t.id ? P.teal : P.muted, cursor:"pointer",
              borderTop: tab===t.id ? `2px solid ${P.teal}` : "2px solid transparent",
              display:"flex", flexDirection:"column", alignItems:"center", gap:1 }}>
            <span style={{ fontSize:17 }}>{t.emoji}</span>
            <span style={{ fontSize:9, fontWeight: tab===t.id ? 700 : 400 }}>{t.label}</span>
          </button>
        ))}
      </div>
      <style>{`*{box-sizing:border-box} body{margin:0} ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-thumb{background:${P.border};border-radius:4px}`}</style>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// HOME TAB
// ════════════════════════════════════════════════════════
function HomeTab({ profile, db, userId, setTab }) {
  const [taskCount, setTaskCount] = useState({ total:0, done:0 });
  const [journalCount, setJournalCount] = useState(0);

  useEffect(() => {
    (async () => {
      const tasks = await db(`tasks?user_id=eq.${userId}`);
      if (tasks) setTaskCount({ total: tasks.length, done: tasks.filter(t=>t.done).length });
      const entries = await db(`journal?user_id=eq.${userId}`);
      if (entries) setJournalCount(entries.length);
    })();
  }, [userId]);

  return (
    <div style={{ padding:16 }}>
      <div style={{ background:`linear-gradient(135deg,#081e3a,#0a2a1e)`, border:`1px solid ${P.border}`,
        borderRadius:18, padding:20, marginBottom:16 }}>
        <div style={{ fontSize:21, fontWeight:800, color:P.white }}>{greet()}, {profile?.name?.split(" ")[0]}! 👋</div>
        <div style={{ fontSize:12, color:P.muted, marginTop:4 }}>Welcome back to Nalaa 🌿</div>
        <div style={{ display:"flex", gap:20, marginTop:16 }}>
          <div>
            <div style={{ fontSize:22, fontWeight:800, color:P.teal }}>{taskCount.done}/{taskCount.total}</div>
            <div style={{ fontSize:10, color:P.muted }}>Tasks done</div>
          </div>
          <div>
            <div style={{ fontSize:22, fontWeight:800, color:P.gold }}>{journalCount}</div>
            <div style={{ fontSize:10, color:P.muted }}>Journal entries</div>
          </div>
        </div>
      </div>

      <div style={{ fontSize:11, fontWeight:700, color:P.teal, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
        Quick Actions
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
        <QuickCard emoji="💬" label="Talk to Nalaa" onClick={()=>setTab("chat")} />
        <QuickCard emoji="✅" label="Add a Task" onClick={()=>setTab("tasks")} />
        <QuickCard emoji="📔" label="Write Journal" onClick={()=>setTab("journal")} />
        <QuickCard emoji="👤" label="Your Profile" onClick={()=>setTab("profile")} />
      </div>
    </div>
  );
}

function QuickCard({ emoji, label, onClick }) {
  return (
    <button onClick={onClick} style={{ background:P.bgCard, border:`1px solid ${P.border}`,
      borderRadius:14, padding:"18px 12px", cursor:"pointer", display:"flex",
      flexDirection:"column", alignItems:"center", gap:8 }}>
      <span style={{ fontSize:26 }}>{emoji}</span>
      <span style={{ fontSize:12, color:P.text, fontWeight:600 }}>{label}</span>
    </button>
  );
}

// ════════════════════════════════════════════════════════
// CHAT TAB
// ════════════════════════════════════════════════════════
function ChatTab({ profile, db, userId }) {
  const [messages, setMessages] = useState([
    { role:"assistant", text:`Hey ${profile?.name?.split(" ")[0]||""} da! நான் நலா. என்ன help வேணும்? 🌿` }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput("");
    setMessages(p=>[...p,{role:"user",text:msg}]);
    setLoading(true);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({
          model:"claude-sonnet-4-6", max_tokens:800,
          system: `You are Nalaa, ${profile?.name||"the user"}'s friendly AI life companion. Reply in casual Tanglish (Tamil+English mix), warm and supportive, like a close friend. Keep replies 3-5 sentences unless asked for more.`,
          messages: [...messages.map(m=>({role:m.role,content:m.text})), {role:"user",content:msg}]
        })
      });
      const data = await res.json();
      const reply = data.content?.[0]?.text || "Sorry, try again da!";
      setMessages(p=>[...p,{role:"assistant",text:reply}]);

      // save chat as a lightweight log (optional, simple)
      await db("journal", "POST", { user_id:userId, content:`[Chat] ${msg}`, mood:null, entry_date: todayKey() }).catch(()=>{});
    } catch {
      setMessages(p=>[...p,{role:"assistant",text:"Connection issue da. Try again! 🙏"}]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"calc(100vh - 130px)" }}>
      <div style={{ flex:1, overflowY:"auto", padding:16 }}>
        {messages.map((m,i)=>(
          <div key={i} style={{ maxWidth:"82%", marginLeft:m.role==="user"?"auto":"0",
            marginRight:m.role==="user"?"0":"auto",
            background: m.role==="user" ? P.tealDark : P.bgCard,
            border:`1px solid ${m.role==="user"?P.teal:P.border}`,
            borderRadius: m.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px",
            padding:"10px 14px", marginBottom:10, fontSize:14, lineHeight:1.6, color:P.text }}>
            {m.text}
          </div>
        ))}
        {loading && <div style={{ color:P.muted, fontSize:13, padding:"8px 4px" }}>Nalaa typing... 💭</div>}
        <div ref={endRef} />
      </div>
      <div style={{ display:"flex", gap:8, padding:"10px 16px 16px", background:P.bgCard, borderTop:`1px solid ${P.border}` }}>
        <input style={{ flex:1, background:P.bgInput, border:`1px solid ${P.border}`, borderRadius:24,
          padding:"10px 16px", color:P.text, fontSize:14, outline:"none" }}
          placeholder="Ask Nalaa..." value={input} onChange={e=>setInput(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&send()} />
        <button onClick={send} style={{ background:P.grad1, border:"none", borderRadius:"50%",
          width:42, height:42, cursor:"pointer", fontSize:16, color:P.white, flexShrink:0 }}>➤</button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// TASKS TAB
// ════════════════════════════════════════════════════════
function TasksTab({ db, userId }) {
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const rows = await db(`tasks?user_id=eq.${userId}&order=created_at.desc`);
    if (rows) setTasks(rows);
    setLoading(false);
  };
  useEffect(() => { load(); }, [userId]);

  const addTask = async () => {
    if (!newTask.trim()) return;
    const res = await db("tasks", "POST", { user_id:userId, title:newTask.trim(), done:false });
    if (res && res[0]) setTasks(p=>[res[0], ...p]);
    setNewTask("");
  };

  const toggleTask = async (id, done) => {
    await db(`tasks?id=eq.${id}`, "PATCH", { done: !done });
    setTasks(p=>p.map(t=>t.id===id?{...t,done:!done}:t));
  };

  const deleteTask = async (id) => {
    await db(`tasks?id=eq.${id}`, "DELETE");
    setTasks(p=>p.filter(t=>t.id!==id));
  };

  if (loading) return <div style={{ padding:16, color:P.muted, fontSize:13 }}>Loading tasks...</div>;

  return (
    <div style={{ padding:16 }}>
      <Card title="✅ Your Tasks">
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          <input style={baseInput} placeholder="New task..." value={newTask}
            onChange={e=>setNewTask(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addTask()} />
          <button onClick={addTask} style={addBtnStyle}>+</button>
        </div>

        {tasks.length===0 && (
          <div style={{ fontSize:13, color:P.muted, textAlign:"center", padding:"16px 0" }}>
            No tasks yet. Add one above! 🌱
          </div>
        )}

        {tasks.map(t=>(
          <div key={t.id} style={{ display:"flex", alignItems:"center", gap:10,
            padding:"10px 0", borderBottom:`1px solid ${P.border}` }}>
            <button onClick={()=>toggleTask(t.id,t.done)} style={{ background:"none", border:"none",
              cursor:"pointer", fontSize:20 }}>{t.done?"✅":"⬜"}</button>
            <span style={{ flex:1, fontSize:14, color: t.done?P.muted:P.text,
              textDecoration: t.done?"line-through":"none" }}>{t.title}</span>
            <button onClick={()=>deleteTask(t.id)} style={{ background:"none", border:"none",
              color:P.red, cursor:"pointer", fontSize:16 }}>✕</button>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// JOURNAL TAB
// ════════════════════════════════════════════════════════
function JournalTab({ db, userId }) {
  const [entries, setEntries] = useState([]);
  const [newEntry, setNewEntry] = useState("");
  const [mood, setMood] = useState(null);
  const [loading, setLoading] = useState(true);

  const MOODS = [["😔","Low"],["😐","Okay"],["🙂","Good"],["😄","Great"],["🤩","Amazing"]];

  const load = async () => {
    const rows = await db(`journal?user_id=eq.${userId}&order=created_at.desc&limit=50`);
    if (rows) setEntries(rows.filter(e => !e.content?.startsWith("[Chat]")));
    setLoading(false);
  };
  useEffect(() => { load(); }, [userId]);

  const addEntry = async () => {
    if (!newEntry.trim()) return;
    const res = await db("journal", "POST", {
      user_id:userId, content:newEntry.trim(), mood, entry_date: todayKey()
    });
    if (res && res[0]) setEntries(p=>[res[0], ...p]);
    setNewEntry(""); setMood(null);
  };

  if (loading) return <div style={{ padding:16, color:P.muted, fontSize:13 }}>Loading journal...</div>;

  return (
    <div style={{ padding:16 }}>
      <Card title="📔 New Entry">
        <textarea style={{ ...baseInput, height:90, marginBottom:10, resize:"none" }}
          placeholder="What's on your mind today?" value={newEntry} onChange={e=>setNewEntry(e.target.value)} />
        <div style={{ display:"flex", gap:6, marginBottom:12 }}>
          {MOODS.map(([e,l])=>(
            <button key={l} onClick={()=>setMood(l)}
              style={{ background: mood===l?P.tealGlow:"transparent",
                border:`1px solid ${mood===l?P.teal:P.border}`, borderRadius:10,
                padding:"6px 8px", cursor:"pointer", fontSize:16 }}>{e}</button>
          ))}
        </div>
        <button onClick={addEntry} style={{ background:P.grad1, border:"none", borderRadius:10,
          padding:"10px 20px", color:P.white, fontSize:13, fontWeight:700, cursor:"pointer" }}>
          Save Entry
        </button>
      </Card>

      <Card title={`📖 Past Entries (${entries.length})`}>
        {entries.length===0 && <div style={{ fontSize:13, color:P.muted }}>No entries yet. Start writing! 🌱</div>}
        {entries.map(e=>(
          <div key={e.id} style={{ padding:"10px 0", borderBottom:`1px solid ${P.border}` }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
              <span style={{ fontSize:11, color:P.muted }}>{e.entry_date}</span>
              {e.mood && <span style={{ fontSize:14 }}>{e.mood}</span>}
            </div>
            <div style={{ fontSize:13, color:P.text, lineHeight:1.6 }}>{e.content}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// PROFILE TAB
// ════════════════════════════════════════════════════════
function ProfileTab({ profile, setProfile, db, userId, onLogout }) {
  const [name, setName] = useState(profile?.name || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setSaving(true);
    await db(`profiles?id=eq.${userId}`, "PATCH", { name: name.trim() });
    setProfile(p=>({ ...p, name: name.trim() }));
    setSaving(false);
    setSaved(true);
    setTimeout(()=>setSaved(false), 2000);
  };

  return (
    <div style={{ padding:16 }}>
      <Card title="👤 Your Profile">
        <div style={{ fontSize:11, color:P.teal, marginBottom:6 }}>Name</div>
        <input style={{ ...baseInput, marginBottom:14 }} value={name} onChange={e=>setName(e.target.value)} />
        <button onClick={save} disabled={saving} style={{ background:P.grad1, border:"none", borderRadius:10,
          padding:"10px 20px", color:P.white, fontSize:13, fontWeight:700, cursor:"pointer" }}>
          {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Changes"}
        </button>
      </Card>

      <Card title="ℹ️ About">
        <div style={{ fontSize:12, color:P.muted, lineHeight:1.6 }}>
          நலா V1 — Your Personal AI Life Companion.<br/>Built with care for your daily life. 🌿
        </div>
      </Card>

      <button onClick={onLogout} style={{ width:"100%", background:"transparent",
        border:`1px solid ${P.red}`, color:P.red, borderRadius:12, padding:14,
        fontSize:14, fontWeight:700, cursor:"pointer", marginTop:8 }}>
        Logout
      </button>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// REUSABLE UI
// ════════════════════════════════════════════════════════
function Card({ title, children }) {
  return (
    <div style={{ background:P.bgCard, border:`1px solid ${P.border}`, borderRadius:14, padding:16, marginBottom:14 }}>
      {title && <div style={{ fontSize:11, fontWeight:700, color:P.teal, textTransform:"uppercase",
        letterSpacing:1, marginBottom:12 }}>{title}</div>}
      {children}
    </div>
  );
}

const baseInput = {
  flex:1, width:"100%", background:P.bgInput, border:`1px solid ${P.border}`, borderRadius:8,
  padding:"10px 12px", color:P.text, fontSize:13, outline:"none", boxSizing:"border-box",
};
const addBtnStyle = {
  background:P.teal+"22", border:`1px solid ${P.teal}44`, color:P.teal,
  borderRadius:8, padding:"8px 16px", cursor:"pointer", fontSize:18, fontWeight:700,
};
