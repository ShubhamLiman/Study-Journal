#!/bin/bash
# Prepares the Ubuntu in which run-shell.js checks the lessons about a real Linux: a small system in
# /srv/journal/base. Every run starts a fresh copy of it (machine.py). Run once, as root, in that Ubuntu.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq systemd-container debootstrap nftables > /dev/null
base=/srv/journal/base
mkdir -p /srv/journal
[ -d $base/etc ] || debootstrap --variant=minbase --components=main,universe --include=systemd,systemd-sysv,systemd-resolved,dbus,sudo,adduser,passwd,openssh-server,openssh-client,curl,ca-certificates,iproute2,procps,lsof,nano,less,whiptail,bind9-dnsutils,iputils-ping,rsync,cron,libpam-systemd,file,tree,python3,golang-go,man-db,locales resolute $base http://archive.ubuntu.com/ubuntu > /dev/null

printf 'SYSTEMD_PAGER=cat\nSYSTEMD_COLORS=0\n' > $base/etc/environment
cat > $base/etc/apt/sources.list << 'END'
deb http://archive.ubuntu.com/ubuntu resolute main universe
deb http://archive.ubuntu.com/ubuntu resolute-updates main universe
deb http://archive.ubuntu.com/ubuntu resolute-security main universe
END
run() { systemd-nspawn -q -D $base --pipe "$@"; }
run /bin/bash -s << 'END'
set -e
id asha > /dev/null 2>&1 || useradd -m -s /bin/bash -c Asha asha
echo 'asha:password' | chpasswd
usermod -aG adm,sudo asha
echo 'asha ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/checker
chmod 440 /etc/sudoers.d/checker
touch /home/asha/.sudo_as_admin_successful; chown asha: /home/asha/.sudo_as_admin_successful
ln -sf /usr/share/zoneinfo/UTC /etc/localtime
printf 'LANG=C.UTF-8\n' > /etc/default/locale
# compiles a program once, so that later runs are quick
runuser -l asha -c 'mkdir -p /tmp/w && cd /tmp/w && printf "package main\nimport (\"fmt\"; \"net/http\"; \"os\"; \"log\")\nfunc main() { fmt.Println(http.StatusOK, os.Args); log.Print() }\n" > main.go && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -o w main.go; rm -r /tmp/w'
ssh-keygen -A > /dev/null
systemctl disable -q ssh.service ssh.socket systemd-networkd-wait-online.service 2> /dev/null || true
systemctl mask -q getty.target console-getty.service apt-daily.timer apt-daily-upgrade.timer man-db.timer fstrim.timer e2scrub_all.timer dpkg-db-backup.timer motd-news.timer systemd-networkd.service systemd-networkd.socket systemd-resolved.service 2> /dev/null || true
: > /etc/motd; chmod -x /etc/update-motd.d/* 2> /dev/null || true
rm -f /etc/legal
# the checker reads where a command ends from the prompt
grep -q checker /etc/bash.bashrc || sed -i '1i # checker\nPROMPT_COMMAND='"'"'PS1="\\036\\$?\\037\\w\\037\\u\\037\\h\\036"; set +o emacs; stty -echo 2> /dev/null'"'"'' /etc/bash.bashrc
END
rm -f $base/etc/resolv.conf $base/etc/machine-id
touch $base/etc/machine-id
mkdir -p /srv/journal/ready
echo ready
