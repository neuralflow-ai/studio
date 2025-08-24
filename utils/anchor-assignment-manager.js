const fs = require('fs').promises;
const path = require('path');

class AnchorAssignmentManager {
    constructor() {
        this.dataDir = path.join(__dirname, '..', 'data');
        this.anchorsFile = path.join(this.dataDir, 'anchors.json');
        this.assignmentsFile = path.join(this.dataDir, 'assignments.json');
        this.schedulesFile = path.join(this.dataDir, 'schedules.json');
        
        this.initializeDataFiles();
    }

    async initializeDataFiles() {
        try {
            await fs.mkdir(this.dataDir, { recursive: true });
            
            // Initialize anchors file
            try {
                await fs.access(this.anchorsFile);
            } catch {
                const defaultAnchors = {
                    anchors: [
                        {
                            id: 'anchor-001',
                            name: 'Ahmed Hassan',
                            specialization: ['news', 'analysis'],
                            availability: 'available',
                            rating: 4.8,
                            totalAssignments: 45,
                            languages: ['Urdu', 'English'],
                            experience: '5 years',
                            contact: '+92-300-1234567'
                        },
                        {
                            id: 'anchor-002',
                            name: 'Fatima Khan',
                            specialization: ['interview', 'special'],
                            availability: 'busy',
                            rating: 4.9,
                            totalAssignments: 62,
                            languages: ['Urdu', 'English', 'Punjabi'],
                            experience: '8 years',
                            contact: '+92-301-2345678'
                        },
                        {
                            id: 'anchor-003',
                            name: 'Muhammad Ali',
                            specialization: ['news', 'sports'],
                            availability: 'available',
                            rating: 4.6,
                            totalAssignments: 38,
                            languages: ['Urdu', 'English'],
                            experience: '4 years',
                            contact: '+92-302-3456789'
                        }
                    ],
                    lastUpdated: new Date().toISOString()
                };
                await fs.writeFile(this.anchorsFile, JSON.stringify(defaultAnchors, null, 2));
            }
            
            // Initialize assignments file
            try {
                await fs.access(this.assignmentsFile);
            } catch {
                const defaultAssignments = {
                    assignments: [],
                    lastUpdated: new Date().toISOString()
                };
                await fs.writeFile(this.assignmentsFile, JSON.stringify(defaultAssignments, null, 2));
            }
            
            // Initialize schedules file
            try {
                await fs.access(this.schedulesFile);
            } catch {
                const defaultSchedules = {
                    schedules: [],
                    lastUpdated: new Date().toISOString()
                };
                await fs.writeFile(this.schedulesFile, JSON.stringify(defaultSchedules, null, 2));
            }
            
        } catch (error) {
            console.error('Error initializing anchor assignment data files:', error);
        }
    }

    async getAnchors() {
        try {
            const data = await fs.readFile(this.anchorsFile, 'utf8');
            return JSON.parse(data).anchors;
        } catch (error) {
            console.error('Error reading anchors:', error);
            return [];
        }
    }

    async getAssignments() {
        try {
            const data = await fs.readFile(this.assignmentsFile, 'utf8');
            return JSON.parse(data).assignments;
        } catch (error) {
            console.error('Error reading assignments:', error);
            return [];
        }
    }

    async getSchedules() {
        try {
            const data = await fs.readFile(this.schedulesFile, 'utf8');
            return JSON.parse(data).schedules;
        } catch (error) {
            console.error('Error reading schedules:', error);
            return [];
        }
    }

    async assignScript(scriptData) {
        try {
            const { scriptId, title, content, category, priority = 'medium', deadline } = scriptData;
            
            // Find best available anchor based on specialization and availability
            const anchors = await this.getAnchors();
            const availableAnchors = anchors.filter(anchor => 
                anchor.availability === 'available' && 
                anchor.specialization.includes(category)
            );
            
            if (availableAnchors.length === 0) {
                throw new Error('No available anchors for this category');
            }
            
            // Select anchor with highest rating
            const selectedAnchor = availableAnchors.sort((a, b) => b.rating - a.rating)[0];
            
            // Create assignment
            const assignment = {
                id: `assignment-${Date.now()}`,
                scriptId,
                anchorId: selectedAnchor.id,
                anchorName: selectedAnchor.name,
                title,
                content,
                category,
                priority,
                deadline: deadline || this.calculateDeadline(priority),
                status: 'assigned',
                assignedAt: new Date().toISOString(),
                estimatedDuration: this.estimateDuration(content),
                notes: ''
            };
            
            // Save assignment
            const assignments = await this.getAssignments();
            assignments.push(assignment);
            
            await fs.writeFile(this.assignmentsFile, JSON.stringify({
                assignments,
                lastUpdated: new Date().toISOString()
            }, null, 2));
            
            // Update anchor availability
            await this.updateAnchorAvailability(selectedAnchor.id, 'busy');
            
            // Send to VP ASSIGNMENTS group (placeholder)
            console.log(`📤 Assignment sent to VP ASSIGNMENTS: ${assignment.id}`);
            console.log(`👤 Anchor: ${selectedAnchor.name}`);
            console.log(`📝 Script: ${title}`);
            
            return {
                success: true,
                assignment,
                anchor: selectedAnchor,
                message: `Script assigned to ${selectedAnchor.name}`
            };
            
        } catch (error) {
            console.error('Error assigning script:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async updateAssignmentStatus(assignmentId, status, notes = '') {
        try {
            const assignments = await this.getAssignments();
            const assignmentIndex = assignments.findIndex(a => a.id === assignmentId);
            
            if (assignmentIndex === -1) {
                throw new Error('Assignment not found');
            }
            
            assignments[assignmentIndex].status = status;
            assignments[assignmentIndex].notes = notes;
            assignments[assignmentIndex].updatedAt = new Date().toISOString();
            
            if (status === 'completed' || status === 'cancelled') {
                // Free up the anchor
                await this.updateAnchorAvailability(assignments[assignmentIndex].anchorId, 'available');
            }
            
            await fs.writeFile(this.assignmentsFile, JSON.stringify({
                assignments,
                lastUpdated: new Date().toISOString()
            }, null, 2));
            
            return {
                success: true,
                assignment: assignments[assignmentIndex]
            };
            
        } catch (error) {
            console.error('Error updating assignment status:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async createSchedule(scheduleData) {
        try {
            const { anchorId, date, timeSlots, type = 'recording' } = scheduleData;
            
            const schedule = {
                id: `schedule-${Date.now()}`,
                anchorId,
                date,
                timeSlots,
                type,
                status: 'scheduled',
                createdAt: new Date().toISOString()
            };
            
            const schedules = await this.getSchedules();
            schedules.push(schedule);
            
            await fs.writeFile(this.schedulesFile, JSON.stringify({
                schedules,
                lastUpdated: new Date().toISOString()
            }, null, 2));
            
            return {
                success: true,
                schedule
            };
            
        } catch (error) {
            console.error('Error creating schedule:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async updateAnchorAvailability(anchorId, availability) {
        try {
            const data = await fs.readFile(this.anchorsFile, 'utf8');
            const anchorsData = JSON.parse(data);
            
            const anchorIndex = anchorsData.anchors.findIndex(a => a.id === anchorId);
            if (anchorIndex !== -1) {
                anchorsData.anchors[anchorIndex].availability = availability;
                anchorsData.lastUpdated = new Date().toISOString();
                
                await fs.writeFile(this.anchorsFile, JSON.stringify(anchorsData, null, 2));
            }
        } catch (error) {
            console.error('Error updating anchor availability:', error);
        }
    }

    calculateDeadline(priority) {
        const now = new Date();
        const hours = {
            'high': 4,
            'medium': 8,
            'low': 24
        };
        
        now.setHours(now.getHours() + (hours[priority] || 8));
        return now.toISOString();
    }

    estimateDuration(content) {
        // Estimate based on content length (words per minute)
        const words = content.split(' ').length;
        const wordsPerMinute = 150; // Average speaking rate
        const minutes = Math.ceil(words / wordsPerMinute);
        return `${minutes} minutes`;
    }

    async getStats() {
        try {
            const anchors = await this.getAnchors();
            const assignments = await this.getAssignments();
            const schedules = await this.getSchedules();
            
            return {
                totalAnchors: anchors.length,
                availableAnchors: anchors.filter(a => a.availability === 'available').length,
                busyAnchors: anchors.filter(a => a.availability === 'busy').length,
                totalAssignments: assignments.length,
                activeAssignments: assignments.filter(a => a.status === 'assigned' || a.status === 'in_progress').length,
                completedAssignments: assignments.filter(a => a.status === 'completed').length,
                upcomingSchedules: schedules.filter(s => new Date(s.date) > new Date()).length
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return {
                totalAnchors: 0,
                availableAnchors: 0,
                busyAnchors: 0,
                totalAssignments: 0,
                activeAssignments: 0,
                completedAssignments: 0,
                upcomingSchedules: 0
            };
        }
    }
}

module.exports = AnchorAssignmentManager;