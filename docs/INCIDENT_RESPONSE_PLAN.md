# Incident Response Plan

**Project:** IT15 POS System  
**Date Created:** April 24, 2026  
**Version:** 1.0  
**Classification:** Confidential  

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [Incident Response Team](#2-incident-response-team)
3. [Detection & Reporting](#3-detection--reporting)
4. [Analysis & Assessment](#4-analysis--assessment)
5. [Containment](#5-containment)
6. [Eradication](#6-eradication)
7. [Recovery](#7-recovery)
8. [Post-Incident Activities](#8-post-incident-activities)
9. [Appendices](#9-appendices)

---

## 1. Executive Summary

### 1.1 Purpose

This Incident Response Plan provides a structured approach to detecting, analyzing, containing, and recovering from security incidents affecting the IT15 POS System. The plan ensures:

- ✓ Rapid identification of security threats
- ✓ Effective containment to minimize damage
- ✓ Quick restoration of normal operations
- ✓ Thorough investigation and documentation
- ✓ Prevention of similar incidents in the future

### 1.2 Incident Classification

| Level | Severity | Impact | Response Time | Examples |
|-------|----------|--------|----------------|----------|
| **Level 1** | Critical | System unavailable, data breach in progress | ≤ 1 hour | Active ransomware, data exfiltration, major breach |
| **Level 2** | High | Significant functionality lost, high-risk vulnerability | ≤ 4 hours | Unauthorized admin access, failed backups |
| **Level 3** | Medium | Partial functionality lost, moderate vulnerability | ≤ 8 hours | Unusual login patterns, minor intrusions |
| **Level 4** | Low | Minor issues, cosmetic problems | ≤ 1 day | Failed login attempts, configuration drift |

### 1.3 Response Time Objectives

| Severity | Detect | Report | Analyze | Contain | Restore |
|----------|--------|--------|---------|---------|---------|
| Critical | < 5 min | < 15 min | < 30 min | < 1 hour | < 4 hours |
| High | < 15 min | < 30 min | < 2 hours | < 4 hours | < 8 hours |
| Medium | < 1 hour | < 4 hours | < 8 hours | < 12 hours | < 24 hours |
| Low | < 4 hours | < 1 day | < 2 days | < 3 days | < 5 days |

---

## 2. Incident Response Team

### 2.1 Team Structure

```
        Incident Commander
        (Project Lead/IT Director)
              |
     ┌────────┼────────┐
     |        |        |
Technical  Security  Communications
  Lead       Lead       Lead
  |          |          |
  ├─DB Admin ├─Analyst1 ├─PR Manager
  ├─Sysadmin ├─Analyst2 ├─Customer Support
  └─Dev Lead └─Analyst3 └─Executive Lead
```

### 2.2 Key Roles & Responsibilities

#### **Incident Commander**
- **Role**: Overall coordination and decision authority
- **Responsibilities**:
  - Declare incident status and severity
  - Authorize containment actions
  - Approve communication to stakeholders
  - Make escalation decisions
  - Approve incident closure
- **Contact**: [Project Lead Name]
- **Escalation**: [IT Director Name]

#### **Technical Lead**
- **Role**: Technical investigation and remediation
- **Responsibilities**:
  - Determine technical root cause
  - Implement containment measures
  - Direct system recovery
  - Manage technical team
- **Team**: DB Admin, System Admin, Development Lead
- **Contact**: [IT Manager Name]

#### **Security Lead**
- **Role**: Security investigation and forensics
- **Responsibilities**:
  - Analyze security logs
  - Determine attack vector
  - Collect forensic evidence
  - Recommend security improvements
- **Team**: Security Analysts
- **Contact**: [Security Officer Name]

#### **Communications Lead**
- **Role**: Internal and external communications
- **Responsibilities**:
  - Draft incident communications
  - Update internal staff
  - Notify affected customers
  - Coordinate with PR/Legal
- **Team**: PR Manager, Customer Support
- **Contact**: [Communications Manager Name]

### 2.3 On-Call Rotation

**24/7 Incident Response Support**:
- Primary on-call: [Name] - Mon-Fri
- Secondary on-call: [Name] - Weekends
- Escalation: [Director Name] - Always available

**Contact Method**: Phone, SMS, Slack emergency channel

**Response Expectation**: 
- Level 1/2: Response within 30 minutes
- Level 3: Response within 1 hour
- Level 4: Response during business hours

---

## 3. Detection & Reporting

### 3.1 Monitoring & Detection Systems

**Automated Detection Sources**:

1. **Security Alerts**
   - Brute force login attempts (LoginRateLimitMiddleware)
   - Multiple failed authentications
   - Privilege escalation attempts
   - Unauthorized access to restricted resources
   - Source: [IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/Middleware/LoginRateLimitMiddleware.cs)

2. **System Monitoring**
   - High CPU usage (> 90% sustained)
   - Disk space critical (< 5% free)
   - Database connectivity issues
   - Application crashes or restarts
   - Network connectivity loss

3. **Security Scanning**
   - Vulnerability scan alerts
   - CodeQL security findings
   - Dependency vulnerability alerts
   - Malware detection

4. **Log Analysis**
   - Unusual error rates
   - SQL injection attempts detected
   - XSS payload attempts
   - Unusual data access patterns
   - Large data exports

5. **User Reports**
   - Users reporting unusual activity
   - Customers reporting unauthorized transactions
   - Employees discovering suspicious files/emails
   - Anonymous security reports

### 3.2 Detection Procedure

**Automated Alert Flow**:
```
Security Event Detected
         ↓
Alert Generated by System
         ↓
Alert Logged in Central Log
         ↓
On-Call Engineer Notified (SMS/Slack)
         ↓
Initial Assessment (Is this a real incident?)
         ↓
If Real → Declare Incident (Severity Level)
If False → Log as False Positive, Close
```

### 3.3 Incident Reporting

**Reporting Channels** (in order of priority):

1. **Emergency Hotline**: +1-555-INCIDENT
2. **Email**: security-incident@company.com
3. **Slack Channel**: #security-incidents
4. **Text Message**: [On-call phone]

**Required Information**:
- What happened?
- When did it occur?
- Who discovered it?
- What systems affected?
- Is data at risk?
- What evidence available?

**Reporting Template**:
```
INCIDENT REPORT

Discovered At: [Date/Time]
Discovered By: [Name/Role]
Severity: [Level 1-4]

Description:
[Detailed description of incident]

Affected Systems:
- [System 1]
- [System 2]

Evidence:
- [Log files]
- [Screenshots]
- [Evidence location]

Status: [Reported/Investigating/Contained/Resolved]
```

### 3.4 Initial Triage

**On receiving report**:
1. **Acknowledge receipt** (within 5 minutes)
2. **Verify incident** - Confirm it's a real security issue
3. **Assess severity** - Classify into Level 1-4
4. **Declare incident** - Notify Incident Commander
5. **Activate response team** - Based on severity level

**Severity Decision Tree**:
```
Is system unavailable?
  ├─ YES → Is data breached/being exfiltrated?
  │        ├─ YES → LEVEL 1 (Critical)
  │        └─ NO → LEVEL 2 (High)
  └─ NO → Is there unauthorized access?
           ├─ YES → LEVEL 2 (High)
           └─ NO → Is this a vulnerability?
                   ├─ YES → LEVEL 3 (Medium)
                   └─ NO → LEVEL 4 (Low)
```

---

## 4. Analysis & Assessment

### 4.1 Incident Investigation

**Objectives**:
- Determine what happened (incident type)
- Determine how it happened (attack vector)
- Determine when it happened (timeline)
- Determine who/what caused it (source)
- Determine extent of impact (scope)

### 4.2 Evidence Collection

**Evidence to Collect**:
- Application logs (Serilog structured logs)
- Security logs (authentication, authorization)
- System logs (OS event logs)
- Network logs (firewall, IDS/IPS)
- Database logs (query logs, change logs)
- File system snapshots
- Memory dumps (for malware analysis)
- Screenshots of affected systems

**Collection Procedure**:
```powershell
# Collect logs
Get-EventLog -LogName Security -Newest 10000 | Export-Csv incident_logs.csv

# Collect application logs
Copy-Item "C:\IT15_FinalProject\logs\*.log" -Destination "C:\incidents\logs\"

# Create system snapshot
Get-Process | Export-Csv incident_processes.csv
Get-NetConnection | Export-Csv incident_connections.csv
```

**Chain of Custody**:
- Document who collected evidence
- Document when it was collected
- Document from where it was collected
- Secure evidence to prevent tampering
- Hash files with SHA-256 for verification

### 4.3 Root Cause Analysis

**Analysis Process**:

1. **Review Attack Timeline**
   ```
   14:30 - Brute force login attempt (5 failures from IP 192.168.1.100)
   14:35 - Account locked for 15 minutes
   14:50 - Login success with locked account (possible bypass?)
   15:00 - Unauthorized access to /admin/users endpoint detected
   15:15 - Data export operation attempted
   ```

2. **Identify Attack Vector**
   - External (internet): Brute force, phishing, vulnerability
   - Internal (employee): Malware, unauthorized access, data theft
   - Supply chain: Third-party compromise, dependency vulnerabilities

3. **Determine Root Cause**
   - Was a known vulnerability exploited?
   - Was authentication bypassed?
   - Was authorization inadequate?
   - Was there a system misconfiguration?
   - Was social engineering involved?

4. **Assess Impact**
   - How many users affected?
   - How much data compromised?
   - How long was access maintained?
   - What data was accessed/modified?
   - What systems were affected?

**Example Analysis**:
```
INCIDENT ANALYSIS

Type: Unauthorized Access & Attempted Data Breach
Attack Vector: Brute Force Login Attack
Root Cause: Weak password policy (user password was "admin123")
Impact: 
  - User account compromised
  - Attempted access to customer records
  - 1 GB of data queried (not exported)
  - Detected and blocked within 15 minutes

Severity: LEVEL 3 (Medium) - Contained quickly, no data loss
```

### 4.4 Severity Escalation

**Escalate to Level 1 if**:
- Confirmed data breach (PII, payment data exfiltrated)
- System completely unavailable
- Ransomware detected
- Active ongoing attack (not contained)
- Multiple systems compromised

**Escalation Notification**:
- Notify Incident Commander (immediately)
- Activate full response team (Level 1-2) or extended team (Level 3)
- Prepare customer notification
- Prepare regulatory disclosure

---

## 5. Containment

### 5.1 Containment Strategy

**Goal**: Stop the attack, prevent spread, preserve evidence

**Containment Levels**:

#### **Level 1 - Immediate (First 5 minutes)**
- Isolate affected systems from network
- Disable compromised user account
- Block suspicious IP addresses
- Preserve logs and memory dumps
- Alert all team members

#### **Level 2 - Short-term (First hour)**
- Disconnect affected systems completely
- Change all privileged passwords
- Reset all security tokens/sessions
- Enable enhanced monitoring
- Brief executive team

#### **Level 3 - Extended (First 4 hours)**
- Deploy enhanced logging and monitoring
- Implement temporary access restrictions
- Update firewall rules
- Scan all systems for indicators of compromise
- Begin damage assessment

### 5.2 Containment Actions by Incident Type

#### **Brute Force Attack**
```
Immediate Actions:
1. Lock compromised account for 24 hours
2. Force password reset
3. Terminate all active sessions
4. Block source IP address (24 hours)
5. Enable MFA requirement

Command:
UPDATE Users SET IsLocked = 1 WHERE Email = 'compromised@example.com';
```

#### **Unauthorized Access**
```
Immediate Actions:
1. Terminate all sessions for compromised user
2. Revoke API tokens
3. Reset all authentication credentials
4. Audit all access logs for this user
5. Notify affected customers

Containment Query:
SELECT * FROM AuditLogs WHERE UserId = [compromised_id] 
  AND Timestamp > [breach_start_time];
```

#### **Data Breach**
```
Immediate Actions:
1. Isolate affected database
2. Stop all export operations
3. Freeze data modifications
4. Preserve forensic evidence
5. Alert legal/compliance team
6. Prepare customer notification

Containment:
- Take affected database offline
- Create read-only snapshot for analysis
- Revoke export permissions
- Enable data access logging
```

#### **Malware/Ransomware**
```
Immediate Actions:
1. Disconnect infected system from network
2. Terminate all running processes
3. Disable network services
4. Scan for malware
5. Check for persistence mechanisms
6. Prepare system rebuild

Containment:
- Isolate system immediately (power off if necessary)
- Preserve memory dump
- Do NOT reboot until analyzed
- Scan backup systems for infection
```

### 5.3 Evidence Preservation

**Do NOT**:
- ❌ Delete any logs
- ❌ Restart systems (may lose evidence)
- ❌ Modify files or configurations
- ❌ Shut down systems without evidence capture
- ❌ Discuss incident on unsecured channels

**Do**:
- ✓ Take screenshots of screens
- ✓ Document all actions taken
- ✓ Preserve memory dumps before shutdown
- ✓ Collect network captures
- ✓ Secure evidence with hash verification

---

## 6. Eradication

### 6.1 Eradication Process

**Goal**: Remove all traces of the attack, repair damage, and verify cleanup

### 6.2 Steps by Incident Type

#### **Brute Force Attack Eradication**
```
1. Change user password to strong random password
2. Reset all sessions and tokens
3. Enable MFA
4. Audit account activity for unauthorized changes
5. Reset permissions to baseline
6. Verify no unauthorized activities in logs
7. Re-enable account
8. Send user notification
```

#### **Unauthorized Access Eradication**
```
1. Revoke all API tokens and session cookies
2. Force re-authentication
3. Audit all actions taken by compromised account
4. Revert any unauthorized changes
5. Reset user password
6. Enable enhanced monitoring
7. Verify access logs clean
8. Resume normal operations
```

#### **Data Breach Eradication**
```
1. Identify exactly what data was accessed
2. Determine if data was copied/exfiltrated
3. Review backup logs (were backups accessed?)
4. Check for persistence mechanisms
5. Patch vulnerability that allowed breach
6. Restore from clean backup if corrupted
7. Verify no backdoors remain
8. Resume normal database operations
```

#### **Malware Eradication**
```
1. Scan system with multiple anti-malware tools:
   - Windows Defender
   - Malwarebytes
   - Kaspersky Rescue Disk
2. Remove all detected malware
3. Scan for rootkits and persistence mechanisms
4. Verify system files integrity
5. Check startup items and services
6. Review running processes
7. If cleanup fails → Full system rebuild required
```

### 6.3 Patch & Configuration Management

**Patching**:
- Deploy security patches immediately
- Test patches on non-production first
- Roll out to production
- Verify patch effectiveness
- Document patch details

**Configuration Hardening**:
- Review security configurations
- Implement additional hardening
- Update firewall rules
- Strengthen access controls
- Enable additional logging

---

## 7. Recovery

### 7.1 Recovery Procedure

**Goal**: Restore systems to normal operations with confidence

### 7.2 Restore from Backup

**If data was corrupted**:
```
1. Identify last known good backup
   - Check backup integrity
   - Verify backup timestamp (must be before incident)
2. Prepare recovery environment
   - Provision recovery server
   - Secure recovery credentials
3. Restore database from backup
   - Restore full backup first
   - Apply incremental backups up to point before breach
4. Verify restored data integrity
   - Run consistency checks
   - Compare checksums
   - Verify critical data present
5. Perform limited testing
   - Test read operations
   - Test write operations
   - Verify application connectivity
6. Switch to restored system
   - Update DNS/routing
   - Redirect traffic
   - Monitor closely
7. Archive old corrupted database
   - For forensic analysis
   - For potential recovery
```

### 7.3 Rebuild & Reimage

**If system cannot be salvaged**:
```
1. Prepare rebuild environment
   - New hardware or VM
   - Clean OS installation
2. Deploy from approved image/configuration
   - Use version-controlled configurations
   - Deploy latest security patches
3. Restore application code
   - Deploy from version control
   - Latest approved version only
4. Restore data from clean backup
   - Use backup from before incident
   - Verify backup integrity
5. Perform full testing
   - Functional testing
   - Security testing
   - Performance testing
6. Cutover to rebuilt system
   - Minimal downtime
   - Rollback plan ready
```

### 7.4 Return to Normal Operations

**Checklist**:
- [ ] System accessibility verified
- [ ] All critical functions working
- [ ] Performance acceptable (< 500ms response time)
- [ ] Monitoring and alerting active
- [ ] Backups resuming normally
- [ ] All users notified
- [ ] Status page updated
- [ ] Enhanced monitoring enabled
- [ ] Incident response team standing by

**Sign-off**:
```
[ ] Incident Commander: _____________ Date: _______
[ ] Technical Lead: _________________ Date: _______
[ ] Security Lead: __________________ Date: _______
```

---

## 8. Post-Incident Activities

### 8.1 Incident Review Meeting

**Timing**: Within 24 hours of incident closure  
**Duration**: 1-2 hours  
**Attendees**: Response team, management, optional external auditor

**Agenda**:
1. Incident recap (what happened?)
2. Timeline review (when did each step occur?)
3. Root cause discussion (why did it happen?)
4. Impact assessment (how bad was it?)
5. Response effectiveness (did we respond well?)
6. Lessons learned (what can we improve?)

### 8.2 Root Cause Analysis Report

**Report Contents**:
```
INCIDENT POST-MORTEM REPORT

Incident ID: INC-2026-001
Date of Incident: April 24, 2026
Date of Report: April 25, 2026
Severity: Level 3 (Medium)

EXECUTIVE SUMMARY
- What happened: Unauthorized login attempt and data access
- Impact: No data loss, incident contained within 15 minutes
- Duration: 30 minutes from detection to containment
- Root cause: Weak password policy implementation

DETAILED ANALYSIS
1. What Happened
   - User account compromised via brute force
   - Attacker accessed /admin/users endpoint
   - Attempted to query customer data
   - Detected and blocked by rate limiting

2. Timeline
   14:30 - Attack initiated (5 failed login attempts)
   14:35 - Account locked by LoginRateLimitMiddleware
   14:50 - Unauthorized successful login (unclear how bypass occurred)
   15:00 - Admin endpoint access detected
   15:02 - Incident alerted and response initiated
   15:15 - Attacker IP blocked
   15:17 - Compromised account disabled
   15:30 - Incident contained

3. Root Cause
   Primary: User password "admin123" easily guessed
   Contributing: No MFA enabled for administrative account
   Contributing: Poor login monitoring (not alerted in real-time)

4. Impact
   - Data accessed: No (query blocked by authorization checks)
   - Data modified: No
   - Downtime: None
   - Users affected: 1
   - Customers notified: No (no customer data compromised)

5. Preventive Measures
   - Mandate MFA for all admin accounts
   - Enforce strong password policy (minimum 10 chars, complexity)
   - Implement real-time alerting for admin access
   - Enable continuous monitoring

RECOMMENDATION
Implement MFA for all users within 30 days
```

### 8.3 Lessons Learned & Improvements

**Questions to Answer**:
1. What did we do well?
2. What could we have done better?
3. What will we do differently next time?
4. What new controls should we implement?
5. What training do we need?

**Example Improvements**:
```
IMPROVEMENTS IDENTIFIED

Immediate (1 week):
- Enable MFA for all admin accounts
- Enforce strong password policy
- Improve real-time alerting

Short-term (1 month):
- Implement EDR (Endpoint Detection & Response)
- Enhanced security monitoring dashboard
- Incident response team training

Medium-term (3 months):
- Implement zero-trust security model
- Deploy behavior analytics
- Security awareness training for all staff
```

### 8.4 Preventive Actions

**Actions to Prevent Similar Incidents**:

| Action | Owner | Timeline | Status |
|--------|-------|----------|--------|
| Implement MFA | IT Security | 1 week | Assigned |
| Enforce password policy | IT Security | 1 week | Assigned |
| Deploy real-time alerting | IT Ops | 2 weeks | Assigned |
| Conduct security training | HR | 1 month | Assigned |
| Implement EDR solution | IT Security | 1 month | Assigned |
| Update security policies | Compliance | 2 weeks | Assigned |

### 8.5 Documentation & Knowledge Base

**Incident Details to Document**:
- Incident ID and classification
- Timeline of events
- Root cause analysis
- Impact assessment
- Response actions taken
- Evidence collected
- Lessons learned
- Preventive measures implemented

**Storage**: Secured shared drive with restricted access

**Retention**: 5 years (regulatory requirement)

### 8.6 Customer Communication

**If customer data was compromised**:

**Notification Timeline**:
- Within 24 hours: Initial notification
- Within 72 hours: Detailed explanation
- Within 1 week: Preventive measures

**Notification Template**:
```
Subject: Security Incident Notification - IT15 POS System

Dear Valued Customer,

We are writing to inform you of a security incident affecting our system.

WHAT HAPPENED:
[Brief, non-technical explanation]

WHAT DATA WAS AFFECTED:
[Specific data types affected]

WHAT WE DID:
- Immediately contained the incident
- Patched the vulnerability
- Enhanced monitoring and security

WHAT YOU SHOULD DO:
- Monitor your account for suspicious activity
- Change your password
- Enable multi-factor authentication
- Contact us if you notice any issues

We take your security seriously and have implemented additional 
protections to prevent similar incidents.

Support Team
security@company.com
+1-555-INCIDENT
```

---

## 9. Appendices

### 9.1 Incident Response Contact List

| Role | Name | Phone | Email | Status |
|------|------|-------|-------|--------|
| **Incident Commander** | [Name] | [Phone] | [Email] | Primary |
| **Deputy IC** | [Name] | [Phone] | [Email] | Backup |
| **Technical Lead** | [Name] | [Phone] | [Email] | Primary |
| **Security Lead** | [Name] | [Phone] | [Email] | Primary |
| **Communications Lead** | [Name] | [Phone] | [Email] | Primary |
| **DB Administrator** | [Name] | [Phone] | [Email] | Team |
| **System Administrator** | [Name] | [Phone] | [Email] | Team |
| **Development Lead** | [Name] | [Phone] | [Email] | Team |
| **IT Director** | [Name] | [Phone] | [Email] | Escalation |
| **Legal/Compliance** | [Name] | [Phone] | [Email] | Notification |

### 9.2 Critical System Information

**Production Systems**:
- API Server: api.company.com (IP: 10.0.1.50)
- Database Server: db.company.com (IP: 10.0.2.100)
- Backup Location: backup.company.com
- Log Aggregation: splunk.company.com

**Disaster Recovery**:
- DR Datacenter: [Location]
- Failover Procedure: [Document]
- RPO: 1 hour
- RTO: 4 hours

### 9.3 Evidence Collection Commands

**Windows Server**:
```powershell
# Collect security events
Get-EventLog -LogName Security -Newest 10000 | Export-Csv C:\incident\security_events.csv

# Collect system events
Get-EventLog -LogName System -Newest 5000 | Export-Csv C:\incident\system_events.csv

# Collect network connections
Get-NetConnection | Export-Csv C:\incident\connections.csv

# Collect running processes
Get-Process | Export-Csv C:\incident\processes.csv

# Collect installed software
Get-ItemProperty HKLM:\Software\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall\* | Export-Csv C:\incident\software.csv
```

**Linux Server** (if applicable):
```bash
# Collect system logs
tar -czf /tmp/incident_logs.tar.gz /var/log/

# Collect auth logs
grep "Failed password\|Failed publickey\|Accepted" /var/log/auth.log > /tmp/auth_analysis.txt

# Collect network connections
netstat -tulpn > /tmp/connections.txt

# Collect running processes
ps auxww > /tmp/processes.txt
```

### 9.4 Forensic Tools & Resources

**Tools to Have Available**:
- FTK Imager (forensic imaging)
- Wireshark (network analysis)
- Volatility (memory analysis)
- Splunk (log analysis)
- Velociraptor (endpoint investigation)

**Resources**:
- SANS Incident Handling Steps: https://www.sans.org/reading_room/
- NIST Cybersecurity Framework: https://www.nist.gov/cyberframework
- OWASP Incident Response Guide: https://owasp.org/

### 9.5 Incident Response Checklist

```
CRITICAL INCIDENT RESPONSE CHECKLIST

☐ DETECTION & REPORT
  ☐ Incident verified as real
  ☐ Severity level assigned
  ☐ Incident ID created
  ☐ Response team activated
  ☐ Incident logged in tracking system

☐ ANALYSIS
  ☐ Initial assessment completed
  ☐ Affected systems identified
  ☐ Evidence collected and preserved
  ☐ Root cause hypothesis formed
  ☐ Incident commander notified

☐ CONTAINMENT
  ☐ Containment strategy approved
  ☐ Immediate actions taken
  ☐ Compromised systems isolated
  ☐ Evidence preserved
  ☐ Monitoring enhanced
  ☐ No spread of incident detected

☐ ERADICATION
  ☐ Threat completely removed
  ☐ Vulnerabilities patched
  ☐ Systems verified clean
  ☐ No backdoors detected
  ☐ Eradication verified

☐ RECOVERY
  ☐ Systems restored
  ☐ Data integrity verified
  ☐ Services resumed
  ☐ Performance acceptable
  ☐ Backups resumed

☐ POST-INCIDENT
  ☐ Post-mortem meeting scheduled
  ☐ Root cause analysis completed
  ☐ Preventive measures identified
  ☐ Lessons documented
  ☐ Training scheduled
  ☐ Incident closed in tracking system
```

---

## Sign-Off

**This Incident Response Plan has been approved and is in effect as of April 24, 2026.**

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Incident Commander | [________________] | [________] | [________] |
| IT Director | [________________] | [________] | [________] |
| Security Officer | [________________] | [________] | [________] |

**Next Review Date**: April 24, 2027  
**Plan Version**: 1.0

