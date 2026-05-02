import { useEffect, useState, useRef } from "react";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, Button, Input } from "../components/ui";

export default function Messages() {
  const [doctors, setDoctors] = useState([]);
  const [me, setMe] = useState(null);
  const [peer, setPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    api.get("/doctors").then((r) => {
      setDoctors(r.data);
      if (r.data.length >= 2) {
        setMe(r.data[0]);
        setPeer(r.data[1]);
      }
    });
  }, []);

  useEffect(() => {
    if (!me || !peer) return;
    api.get("/messages", { params: { user_id: me.id, peer_id: peer.id } }).then((r) => setMessages(r.data));
  }, [me, peer]);

  useEffect(() => {
    ref.current?.scrollTo(0, ref.current.scrollHeight);
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    await api.post("/messages", { sender_id: me.id, recipient_id: peer.id, body });
    setBody("");
    const r = await api.get("/messages", { params: { user_id: me.id, peer_id: peer.id } });
    setMessages(r.data);
  };

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Secure Messaging" subtitle="Internal clinical chat" />

      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-200px)]">
        <Card className="col-span-3 !p-0 overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Logged in as</p>
            <select
              className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm"
              value={me?.id || ""}
              onChange={(e) => setMe(doctors.find((d) => d.id === Number(e.target.value)))}
            >
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto custom-scroll">
            {doctors.filter((d) => d.id !== me?.id).map((d) => (
              <button
                key={d.id}
                className={`w-full text-left p-3 border-b border-slate-100 hover:bg-slate-50 ${peer?.id === d.id ? "bg-teal-50" : ""}`}
                onClick={() => setPeer(d)}
              >
                <p className="font-medium text-sm">{d.full_name}</p>
                <p className="text-xs text-slate-500">{d.specialty}</p>
              </button>
            ))}
          </div>
        </Card>

        <Card className="col-span-9 !p-0 overflow-hidden flex flex-col">
          {peer ? (
            <>
              <div className="p-4 border-b border-slate-100">
                <p className="font-display text-lg font-semibold">{peer.full_name}</p>
                <p className="text-xs text-slate-500">{peer.specialty} · {peer.email}</p>
              </div>
              <div ref={ref} className="flex-1 p-5 overflow-y-auto custom-scroll space-y-3 bg-slate-50/50">
                {messages.length === 0 && (
                  <p className="text-center text-slate-400 text-sm">No messages yet — say hello.</p>
                )}
                {messages.map((m) => {
                  const mine = m.sender_id === me?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[70%] px-4 py-2 rounded-2xl text-sm ${
                        mine ? "bg-primary text-on-primary rounded-br-sm" : "bg-white border border-slate-200 rounded-bl-sm"
                      }`}>
                        <p>{m.body}</p>
                        <p className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-slate-400"}`}>{fmtAgo(m.ts)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={send} className="p-3 border-t border-slate-100 flex gap-2">
                <Input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1"
                />
                <Button type="submit">Send</Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400">Select a recipient</div>
          )}
        </Card>
      </div>
    </>
  );
}
