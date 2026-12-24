# shared by the screen tests: a free port for each run, so that two people can test at the same time
import socket
def free_port():
    s=socket.socket(); s.bind(('127.0.0.1',0)); n=s.getsockname()[1]; s.close(); return str(n)
PORT=free_port()
SEED="Math.random=()=>2026/2**32"   # a new game draws its number from Math.random: every test plays game 2026
