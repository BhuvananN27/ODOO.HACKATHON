All endpoints /api/v1 JSON. All writes POST then refetch /state. Errors {error:string}. Dates YYYY-MM-DD and time HH:mm IST, money rupees, IDs number. Email admin@firstgear.test or owner, learner, instructor, parent. Password FirstGear!. POST /login {email,password} returns {id,name,email,role,learnerId?,instructorId?}, GET /me same or 401. POST /logout {}.
GET /state returns {user, today, now:'HH:mm', config:{gst:18,extra:450,trial:30,buffer:15,retest:7,pass:9}, ...arrays below}. All arrays always present but role scoped or empty. admin and owner full access, instructor own lessons and all progress, learner+parent linked learner, parent read only.
courses [{id,name,price,minutes,count,type:'car'|'scooter'}] refresher id=4 count 0
enquiries [{id,name,phone,courseId,channel,time,address,hasLL:boolean,trial:boolean,status:'New'|'Contacted'|'Trial'|'Enrolled'|'Closed',date,learnerId?,followUp?}]
learners [{id,name,phone,address,time,courseId,enquiryId,enrolled:boolean,date,remaining,owed,ready:boolean,stage:string,ll?,issued?,expires?,earliest?,llTest?,signature:boolean,fullLicence:boolean}]
stage = Trial | Enrolled | Documents | Applied | Waiting | Eligible | Expired | Booked | Passed | Failed
documents [{id,learnerId,kind:'ID'|'Address'|'Photo'|'Signature',date}]
instructors [{id,name,woman:boolean,start,end,rate}] single shift per instructor
leave [{id,instructorId,from,to,reason}]
lessons [{id,learnerId,instructorId,vehicleId,date,time,minutes,kind:'course'|'extra'|'refresher'|'trial'|'test',status:'scheduled'|'completed'|'late'|'cancelled'|'absent',pickup:boolean,woman:'any'|'preferred'|'required',note?,scores?:Record<string,number>,invoiceId?}]
skills [string]
attempts [{id,learnerId,date,score,passed:boolean}]
tests [{id,learnerId,date,time,vehicleId,result:'Booked'|'Passed'|'Failed',attempt}]
vehicles [{id,name:'Car 7',plate,type:'car'|'scooter',gearbox,status:'operational'|'in_garage'|'broken_down'|'retired',rc,insurance,puc,service}] last four dates
fuel [{id,vehicleId,date,litres,cost}]
services [{id,vehicleId,date,note,cost}]
usage [{id,vehicleId,date,time,end,driver}]
fines [{id,vehicleId,date,time,cost,driver:string}] 'Unresolved' if unknown
breakdowns [{id,vehicleId,reason,date,applied:boolean,items:[{lessonId,vehicleId?,instructorId?,date?,time?,reasons:string[],alternatives:string[]}]}] missing vehicleId means unresolved
invoices [{id,learnerId,date,stream,fee,government,gst,total,paid}] gst amount
payments [{id,invoiceId,learnerId,date,amount,method}]
outbox [{id,date,time,to,message,sendOn}]
audit [{id,date,time,actor,action,detail}]
shares [{id,token,expires,revoked:boolean}]
reviews [{id,learnerId,note,date}]

POST /enquiries {name,phone,courseId,address?,time?,hasLL?:boolean,trial?:boolean,channel?:'Web'|'Call'|'Walk-in'|'WhatsApp'} -> {id}
POST /enquiries/:id {status?:'Contacted'|'Closed',followUp?}
POST /enquiries/:id/trial {} -> {learnerId} creates trial learner, then book via /lessons
POST /enquiries/:id/enrol {signature?:dataURL,fullLicence?:boolean,government?:number,email?:string,password?:string} -> {learnerId} direct OR after trial, fullLicence required for Refresher, optionally create learner login with email and password >=8 chars
POST /documents {learnerId,kind,data:dataURL} photo/signature png/jpeg, pdf accepted for ID/Address too, max 3MB raw; GET /documents/:id returns raw
GET /availability?learnerId=&date=&pickup=false&woman=any&moveId= (omit moveId if new) -> [{time,vehicleId,instructorId}] best match per slot
POST /lessons {learnerId,date,time,vehicleId?,instructorId?,pickup?:boolean,woman?,extra?:boolean} -> {id}. trial if unenrolled, refresher if id=4, extra auto if depleted or explicit extra=true
POST /lessons/:id/move same body without learnerId; POST /lessons/:id/cancel {}
POST /lessons/:id/complete {note:string,scores:Record<string,1..5>} or {absent:true}
POST /instructors/:id {start,end,rate}
POST /leave {instructorId,from,to,reason}
POST /practice/start {} -> {id,questions:[{text,options:string[]}]} learner only
POST /practice/:id {answers:number[]} zero-based -> {score,passed,correct:number[]}
POST /licences {learnerId,llTest?,ll?,issued?,applied?:true}
POST /tests {learnerId,date,time,override?:string} override reason if debt
POST /tests/:id {result:'Passed'|'Failed'}
POST /reviews {note} learner only
POST /vehicles/:id {rc?,insurance?,puc?,status?} breakdown only via route below
POST /fuel or /services or /usage or /fines as above omit id and fines.driver
POST /vehicles/:id/breakdown {reason} -> breakdown object. POST /reassignments/:id/apply {}. POST /reassignments/:id/refresh {} recompute.
POST /invoices {learnerId,fee,government,stream:'Licence services'|'Extra lessons'}
POST /payments {invoiceId,method:'Cash'|'Card'|'UPI',amount}
GET /payroll?month=YYYY-MM -> [{instructorId,name,hours,rate,pay}]
GET /analytics/summary?range=day|week|month -> {range,from,to,income,receivables,byCourse,byStream,byMethod,vehicles:[{name,cost,breakdowns}],instructors:[{name,hours,utilisation}],passed,firstAttempts,enquiries,enrolled} by* are Record<string,number>, percentages 0..100
POST /shares {range} -> {token}, POST /shares/:id/revoke {}, GET /share/:token public same as summary
